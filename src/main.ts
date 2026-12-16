import './style.css'
import { APP_CONFIG } from './config'
import { GlobeApp } from './core/app'
import type { MapBackend } from './core/backend'
import type { DetailsModel } from './core/types'
import { featureForEntry } from './knowledge/feature'
import { plateAt, plateById, type PlateInfo } from './plates/catalog'
import type { FlatMapApp } from './core/flatMap'
import { formatLat, formatLon, formatLonLat, type LandFile } from './core/geo'
import { validatePlugin } from './core/plugin'
import { subsolarPoint } from './core/solar'
import { plugins } from './plugins'
import { schematicViewpoint } from './viewpoints/schematic'
import { renderDetails } from './ui/details'
import { createUiHost } from './ui/host'
import { createLayout, type LayoutRefs } from './ui/layout'
import { closePlateModal, openPlateModal } from './ui/plateModal'
import { openPlateBrowser } from './ui/plateBrowser'
import { renderToolbar, updateToolbar } from './ui/toolbar'

interface SavedView {
  time?: string
  speed?: string
  tool?: string
  layers?: Record<string, boolean>
}

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

function showFatal(
  refs: LayoutRefs,
  title = '无法启动地图',
  detail = '3D 与 2D 渲染都不可用，请检查浏览器设置。',
): void {
  const box = document.createElement('div')
  box.className = 'fatal'
  const heading = document.createElement('h2')
  heading.textContent = title
  const paragraph = document.createElement('p')
  paragraph.textContent = detail
  box.append(heading, paragraph)
  refs.stage.append(box)
}

function formatFieldTime(iso: string | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')} ${String(date.getUTCHours()).padStart(2, '0')}Z`
}

const LAYER_GROUP_ORDER = ['底图', '构造', '自然', '海洋', '人文', '其他']
const LAYER_CHILD_ORDER = [
  'terrain',
  'graticule',
  'knowledge.构造板块',
  'plate-boundaries',
  'faults',
  'earthquakes',
  'volcanoes',
  'knowledge.地勘',
  'seafloor-age',
  'currents',
  'current-field',
  'sst-field',
  'knowledge.海洋地理',
  'knowledge.自然地理',
  'knowledge.人文地理',
]
const openLayerGroups = new Set<string>(['底图'])
let fieldPlaybackTimer: number | null = null
let fieldPlaybackLayer: string | null = null
let layerGroupsInitialized = false

function renderLayerPanel(refs: LayoutRefs, app: MapBackend): void {
  const layers = app.listLayers()
  if (fieldPlaybackTimer !== null && fieldPlaybackLayer) {
    const playingLayer = layers.find((layer) => layer.id === fieldPlaybackLayer)
    if (!playingLayer?.visible) {
      window.clearInterval(fieldPlaybackTimer)
      fieldPlaybackTimer = null
      fieldPlaybackLayer = null
    }
  }
  refs.layersCount.textContent = String(layers.length)
  const panelScroll = refs.layersPanel.scrollTop
  const groups = new Map<string, typeof layers>()
  for (const layer of layers) {
    const group = layer.group ?? '其他'
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group)!.push(layer)
  }
  if (!layerGroupsInitialized) {
    for (const [groupName, groupLayers] of groups) {
      if (groupName !== '底图' && groupLayers.some((layer) => layer.visible)) {
        openLayerGroups.add(groupName)
      }
    }
    layerGroupsInitialized = true
  }

  const groupOrder = [
    ...LAYER_GROUP_ORDER.filter((group) => groups.has(group)),
    ...[...groups.keys()].filter((group) => !LAYER_GROUP_ORDER.includes(group)),
  ]

  const sections = groupOrder.map((groupName) => {
    const groupLayers = [...(groups.get(groupName) ?? [])].sort((a, b) => {
      const ai = LAYER_CHILD_ORDER.indexOf(a.id)
      const bi = LAYER_CHILD_ORDER.indexOf(b.id)
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi)
    })
    const open = openLayerGroups.has(groupName)
    const visibleCount = groupLayers.filter((layer) => layer.visible).length
    const section = document.createElement('section')
    section.className = 'layer-group'
    if (open) section.classList.add('is-open')

    const head = document.createElement('div')
    head.className = 'layer-group-head'

    const disclosure = document.createElement('button')
    disclosure.type = 'button'
    disclosure.className = 'layer-group-disclosure'
    disclosure.setAttribute('aria-expanded', String(open))
    disclosure.setAttribute('aria-label', `${open ? '收起' : '展开'}${groupName}`)
    disclosure.textContent = '▸'
    disclosure.addEventListener('click', () => {
      if (open) openLayerGroups.delete(groupName)
      else openLayerGroups.add(groupName)
      renderLayerPanel(refs, app)
    })

    const parentInput = document.createElement('input')
    parentInput.type = 'checkbox'
    parentInput.className = 'layer-group-parent'
    parentInput.checked = visibleCount === groupLayers.length
    parentInput.indeterminate = visibleCount > 0 && visibleCount < groupLayers.length
    parentInput.title = `开启 / 关闭「${groupName}」全部图层`
    parentInput.addEventListener('change', () => {
      openLayerGroups.add(groupName)
      for (const layer of groupLayers) app.setLayerVisible(layer.id, parentInput.checked)
      renderLayerPanel(refs, app)
    })

    const title = document.createElement('button')
    title.type = 'button'
    title.className = 'layer-group-title'
    title.textContent = groupName
    title.setAttribute('aria-expanded', String(open))
    title.addEventListener('click', () => {
      if (open) openLayerGroups.delete(groupName)
      else openLayerGroups.add(groupName)
      renderLayerPanel(refs, app)
    })

    const groupCount = document.createElement('span')
    groupCount.className = 'layer-group-count'
    groupCount.textContent = `${visibleCount}/${groupLayers.length}`
    groupCount.title = `已开启 ${visibleCount} / 共 ${groupLayers.length} 层`

    head.append(disclosure, parentInput, title, groupCount)
    section.append(head)

    if (open) {
      const children = document.createElement('div')
      children.className = 'layer-group-children'
      for (const layer of groupLayers) {
        const item = document.createElement('label')
        item.className = 'layer-item'
        const tips = [layer.source, layer.license, layer.updated].filter(Boolean).join(' · ')
        if (tips) item.title = tips
        if (layer.id === 'knowledge.构造板块') {
          item.title = [tips, '主要 10 个 · 小板块 41 个'].filter(Boolean).join(' · ')
        }

        const input = document.createElement('input')
        input.type = 'checkbox'
        input.checked = layer.visible
        input.addEventListener('change', () => {
          app.setLayerVisible(layer.id, input.checked)
          renderLayerPanel(refs, app)
        })
        const dot = document.createElement('span')
        dot.className = 'layer-dot'
        dot.style.background = layer.color ?? '#9fb8cf'
        const text = document.createElement('span')
        text.className = 'layer-name'
        text.textContent = layer.title
        item.append(input, dot, text)

        if (layer.loading) {
          const count = document.createElement('span')
          count.className = 'layer-count is-loading'
          count.textContent = '加载中'
          item.append(count)
        } else if (layer.count !== undefined && layer.count > 1) {
          const count = document.createElement('span')
          count.className = 'layer-count'
          count.textContent = String(layer.count)
          count.title = `${layer.count} 个条目`
          item.append(count)
        }
        children.append(item)
        if (layer.visible && layer.times && layer.times.length > 1) {
          const timeRow = document.createElement('div')
          timeRow.className = 'layer-time-row'
          const timeLabel = document.createElement('span')
          timeLabel.textContent = '数据时间'
          const select = document.createElement('select')
          select.className = 'layer-time-select'
          select.disabled = Boolean(layer.loading)
          for (const time of layer.times) {
            const option = document.createElement('option')
            option.value = time
            option.textContent = formatFieldTime(time)
            option.selected = time === layer.time
            select.append(option)
          }
          select.addEventListener('change', () => {
            if (fieldPlaybackTimer !== null) {
              window.clearInterval(fieldPlaybackTimer)
              fieldPlaybackTimer = null
              fieldPlaybackLayer = null
            }
            app.setLayerTime?.(layer.id, select.value)
            renderLayerPanel(refs, app)
          })
          const play = document.createElement('button')
          play.type = 'button'
          play.className = 'layer-time-play'
          const playing = fieldPlaybackLayer === layer.id && fieldPlaybackTimer !== null
          play.textContent = playing ? '⏸' : '▶'
          play.title = playing ? '暂停时间播放' : '播放时间'
          play.addEventListener('click', () => {
            if (fieldPlaybackTimer !== null) {
              window.clearInterval(fieldPlaybackTimer)
              fieldPlaybackTimer = null
              fieldPlaybackLayer = null
            }
            if (playing) {
              renderLayerPanel(refs, app)
              return
            }
            const times = layer.times ?? []
            if (times.length < 2) return
            let index = Math.max(0, times.indexOf(layer.time ?? times[0]))
            fieldPlaybackLayer = layer.id
            fieldPlaybackTimer = window.setInterval(() => {
              const current = app.listLayers().find((item) => item.id === layer.id)
              if (!current?.visible) {
                window.clearInterval(fieldPlaybackTimer!)
                fieldPlaybackTimer = null
                fieldPlaybackLayer = null
                renderLayerPanel(refs, app)
                return
              }
              index = (index + 1) % times.length
              app.setLayerTime?.(layer.id, times[index])
              renderLayerPanel(refs, app)
            }, 1200)
            renderLayerPanel(refs, app)
          })
          timeRow.append(timeLabel, select, play)
          children.append(timeRow)
        }
      }
      section.append(children)
    }
    return section
  })

  refs.layersList.replaceChildren(...sections)
  refs.layersPanel.scrollTop = panelScroll
  syncLegend(refs, app)
}

function setLayersOpen(refs: LayoutRefs, open: boolean): void {
  refs.layersPanel.hidden = !open
  refs.layersButton.setAttribute('aria-expanded', String(open))
}

function syncLegend(refs: LayoutRefs, app: MapBackend): void {
  const layers = app.listLayers()
  const visible = (id: string): boolean => Boolean(layers.find((layer) => layer.id === id)?.visible)
  const items: Array<{ label: string; className: string }> = []
  if (visible('plate-boundaries')) {
    items.push({ label: '离散', className: 'divergent' })
    items.push({ label: '汇聚', className: 'convergent' })
    items.push({ label: '转换', className: 'transform' })
  }
  if (visible('earthquakes')) {
    items.push({ label: '浅源', className: 'quake-shallow' })
    items.push({ label: '中源', className: 'quake-intermediate' })
    items.push({ label: '深源', className: 'quake-deep' })
  }
  if (visible('volcanoes')) items.push({ label: '火山', className: 'volcano' })
  if (visible('faults')) {
    items.push({ label: '逆冲', className: 'fault-reverse' })
    items.push({ label: '正断', className: 'fault-normal' })
    items.push({ label: '走滑', className: 'fault-slip' })
  }
  if (visible('currents')) {
    items.push({ label: '暖流', className: 'current-warm' })
    items.push({ label: '寒流', className: 'current-cold' })
    items.push({ label: '箭头 = 流向', className: 'current-flow' })
  }
  if (visible('current-field')) {
    items.push({ label: '0.2 m/s', className: 'field-speed-1' })
    items.push({ label: '0.5 m/s', className: 'field-speed-2' })
    items.push({ label: '1.0 m/s', className: 'field-speed-3' })
    const fieldLayer = layers.find((layer) => layer.id === 'current-field')
    items.push({
      label: `HYCOM ${formatFieldTime(fieldLayer?.time) || '快照'}`,
      className: 'field-time',
    })
  }
  if (visible('sst-field')) {
    items.push({ label: '0°C', className: 'sst-0' })
    items.push({ label: '10°C', className: 'sst-10' })
    items.push({ label: '20°C', className: 'sst-20' })
    items.push({ label: '30°C', className: 'sst-30' })
    const sstLayer = layers.find((layer) => layer.id === 'sst-field')
    items.push({
      label: `SST ${formatFieldTime(sstLayer?.time) || '快照'}`,
      className: 'field-time',
    })
  }
  if (visible('seafloor-age')) {
    items.push({ label: '0–10 Ma', className: 'age-0' })
    items.push({ label: '10–33', className: 'age-1' })
    items.push({ label: '33–66', className: 'age-2' })
    items.push({ label: '66–100', className: 'age-3' })
    items.push({ label: '100–150', className: 'age-4' })
    items.push({ label: '150+', className: 'age-5' })
  }
  if (visible('terrain')) items.push({ label: '地形 / 海深', className: 'terrain' })

  refs.legend.hidden = items.length === 0
  refs.legend.replaceChildren(
    ...items.map((item) => {
      const span = document.createElement('span')
      const swatch = document.createElement('i')
      swatch.className = `swatch ${item.className}`
      span.append(swatch, document.createTextNode(item.label))
      return span
    }),
  )
}

function syncViewpoint(refs: LayoutRefs, app: MapBackend): void {
  const pack = app.getViewpoint()
  refs.dataBadge.textContent = pack?.scope === 'official' ? '官方标准地图' : '示意数据 · 非官方'
  refs.dataBadge.dataset.scope = pack?.scope ?? 'schematic'
  refs.sourceNote.textContent = pack?.source ?? ''
  refs.sourceNote.title = pack?.source ?? ''
}

function syncNotice(refs: LayoutRefs, app: MapBackend): void {
  const text = app.getViewpoint()?.notice ?? ''
  if (!text) {
    refs.notice.hidden = true
    return
  }
  refs.noticeText.textContent = text
  refs.notice.hidden = false
}

function focusPlate(app: MapBackend, info: PlateInfo, isFlat: boolean): void {
  if (!info.entry.location) return
  app.setInitialView(info.entry.location.lon, info.entry.location.lat)
  app.setSelection(info.entry.location)
  app.zoom(isFlat ? 2.2 : 0.75)
}

function renderPlateActions(
  refs: LayoutRefs,
  details: DetailsModel | null,
  app: MapBackend,
  isFlat: boolean,
): void {
  refs.info.querySelector('.info-actions')?.remove()
  if (!details?.featureId) return
  const info = plateById.get(details.featureId)
  if (!info) return
  const actions = document.createElement('div')
  actions.className = 'info-actions'
  const open = document.createElement('button')
  open.type = 'button'
  open.textContent = '查看平面图'
  open.addEventListener('click', () => openPlateModal(info.id, details.title, details.note))
  const locate = document.createElement('button')
  locate.type = 'button'
  locate.textContent = '定位到板块'
  locate.addEventListener('click', () => focusPlate(app, info, isFlat))
  actions.append(open, locate)
  refs.info.append(actions)
}

async function boot(): Promise<void> {
  const root = document.querySelector<HTMLDivElement>('#app')
  if (!root) throw new Error('#app is missing')
  const refs = createLayout(root)

  const landJson = (await import('../data/land-50m.json')).default as unknown as LandFile

  let savedView: SavedView | null = null
  try {
    const raw = sessionStorage.getItem('terrashell.view')
    if (raw) savedView = JSON.parse(raw) as SavedView
  } catch {
    savedView = null
  }

  const webglAvailable = canUseWebGL()
  const params = new URLSearchParams(window.location.search)
  const force2d = params.has('2d') || params.get('mode') === '2d'

  let globe: GlobeApp | null = null
  if (!force2d) {
    try {
      globe = new GlobeApp({ container: refs.stage, land: landJson })
    } catch (error) {
      console.warn('[globe] WebGL unavailable, falling back to 2D', error)
    }
  }

  let app: MapBackend
  if (globe) {
    app = globe
    const ui = createUiHost(refs)
    const seen = new Set<string>()
    const validPlugins = []
    for (const plugin of plugins) {
      const errors = validatePlugin(plugin)
      if (errors.length > 0) {
        console.error(`[plugins] skip ${plugin.id || '(no id)'}:`, errors)
        continue
      }
      if (seen.has(plugin.id)) {
        console.error(`[plugins] duplicate id, keeping the first: ${plugin.id}`)
        continue
      }
      seen.add(plugin.id)
      validPlugins.push(plugin)
    }

    let loaded = 0
    for (const plugin of validPlugins) {
      try {
        plugin.setup({ app: globe, ui })
        loaded += 1
      } catch (error) {
        console.error(`[plugins] ${plugin.id} failed to set up`, error)
      }
    }

    if (loaded === 0) {
      showFatal(
        refs,
        '没有加载到任何插件',
        '检查 src/plugins/*.plugin.ts 的默认导出与 setup()。',
      )
      return
    }
  } else {
    let flat: FlatMapApp
    try {
      const { FlatMapApp: Flat } = await import('./core/flatMap')
      flat = new Flat({
        container: refs.stage,
        land: landJson,
        viewpoint: {
          ...schematicViewpoint,
          notice: APP_CONFIG.boundaryNotice || schematicViewpoint.notice,
        },
      })
    } catch (error) {
      console.error(error)
      showFatal(refs)
      return
    }
    app = flat
  }

  const canSwitchTo3D = globe !== null || (force2d && webglAvailable)
  if (savedView?.layers) {
    for (const [id, visible] of Object.entries(savedView.layers)) {
      app.setLayerVisible(id, visible)
    }
  }

  const isFlat = globe === null
  if (isFlat) {
    refs.stageHint.textContent = '拖拽平移 · 滚轮缩放'
  }

  if (import.meta.env.DEV) {
    ;(window as unknown as { __TERRASHELL__?: MapBackend }).__TERRASHELL__ = app
  }

  let currentSun = { lon: 0, lat: 0 }
  let currentDate = new Date()
  let playing = false
  let timer: number | null = null
  let lastTick = 0
  let speed = Number(savedView?.speed)
  if (![1, 60, 600].includes(speed)) speed = 1
  refs.solarSpeed.value = String(speed)

  const solarTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  const formatDateValue = (date: Date): string =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

  const startOfDay = (date: Date): Date => {
    const copy = new Date(date)
    copy.setHours(0, 0, 0, 0)
    return copy
  }

  const applyDate = (date: Date): void => {
    currentDate = new Date(date)
    const point = subsolarPoint(currentDate)
    currentSun = point
    app.setSunAt(point)
    refs.solarPoint.textContent = `${formatLat(point.lat, 1)} · ${formatLon(point.lon, 1)}`
    refs.solarTime.textContent = `${solarTimeFormatter.format(currentDate)} 本地`
    refs.solarDate.value = formatDateValue(currentDate)
    refs.solarSlider.value = String(currentDate.getHours() * 60 + currentDate.getMinutes())
  }

  const tick = (): void => {
    if (!playing) return
    const stamp = performance.now()
    const elapsed = Math.min(2000, stamp - lastTick)
    lastTick = stamp
    applyDate(new Date(currentDate.getTime() + elapsed * speed))
  }

  const setPlaying = (next: boolean): void => {
    if (playing === next) return
    playing = next
    refs.solarPlay.setAttribute('aria-pressed', String(playing))
    refs.solarPlay.textContent = playing ? '⏸ 暂停' : '▶ 播放'
    if (playing) {
      lastTick = performance.now()
      timer = window.setInterval(tick, 200)
    } else if (timer !== null) {
      window.clearInterval(timer)
      timer = null
    }
  }

  const savedTime = savedView?.time ? new Date(savedView.time) : null
  applyDate(savedTime && !Number.isNaN(savedTime.getTime()) ? savedTime : new Date())

  refs.solarSlider.addEventListener('input', () => {
    setPlaying(false)
    const date = startOfDay(currentDate)
    date.setMinutes(Number(refs.solarSlider.value))
    applyDate(date)
  })
  refs.solarPlay.addEventListener('click', () => {
    setPlaying(!playing)
  })
  refs.solarDate.addEventListener('change', () => {
    const [year, month, day] = refs.solarDate.value.split('-').map(Number)
    if (!year || !month || !day) {
      refs.solarDate.value = formatDateValue(currentDate)
      return
    }
    setPlaying(false)
    const next = new Date(currentDate)
    next.setFullYear(year, month - 1, day)
    applyDate(next)
  })
  refs.solarSpeed.addEventListener('change', () => {
    speed = Number(refs.solarSpeed.value) || 1
    lastTick = performance.now()
  })
  refs.solarNow.addEventListener('click', () => {
    applyDate(new Date())
    lastTick = performance.now()
  })
  refs.solarLocate.addEventListener('click', () => {
    app.setInitialView(currentSun.lon, currentSun.lat)
  })

  const currentMode = globe ? '3d' : '2d'
  refs.mode3d.classList.toggle('is-active', currentMode === '3d')
  refs.mode2d.classList.toggle('is-active', currentMode === '2d')
  refs.mode3d.setAttribute('aria-pressed', String(currentMode === '3d'))
  refs.mode2d.setAttribute('aria-pressed', String(currentMode === '2d'))
  if (!canSwitchTo3D) {
    refs.mode3d.disabled = true
    refs.mode3d.title = '当前环境没有可用的 WebGL'
  }

  const persistView = (): void => {
    try {
      const layers: Record<string, boolean> = {}
      for (const layer of app.listLayers()) layers[layer.id] = layer.visible
      sessionStorage.setItem(
        'terrashell.view',
        JSON.stringify({
          time: currentDate.toISOString(),
          speed: refs.solarSpeed.value,
          tool: app.getActiveToolId(),
          layers,
        }),
      )
    } catch {
      // Session storage can be unavailable in privacy modes.
    }
  }

  const switchMode = (mode: '3d' | '2d'): void => {
    if (mode === currentMode) return
    if (mode === '3d' && !canSwitchTo3D) return
    persistView()
    const url = new URL(window.location.href)
    if (mode === '2d') {
      url.searchParams.set('2d', '1')
    } else {
      url.searchParams.delete('2d')
      url.searchParams.delete('mode')
    }
    window.location.assign(url.toString())
  }
  refs.mode3d.addEventListener('click', () => switchMode('3d'))
  refs.mode2d.addEventListener('click', () => switchMode('2d'))

  const tools = app.listTools()
  const savedTool = savedView?.tool
  if (savedTool && tools.some((tool) => tool.id === savedTool)) {
    app.setTool(savedTool)
  }
  renderToolbar(refs.toolbar, tools, app.getActiveToolId(), (id) => app.setTool(id))
  refs.toolHint.textContent =
    isFlat && app.getActiveToolId() === 'move'
      ? '拖拽平移 · 滚轮缩放 · 双击放大'
      : (tools.find((tool) => tool.id === app.getActiveToolId())?.hint ?? '')
  renderLayerPanel(refs, app)
  syncViewpoint(refs, app)
  syncNotice(refs, app)

  app.events.on('tool:change', ({ id }) => {
    updateToolbar(refs.toolbar, id)
    const tool = app.listTools().find((item) => item.id === id)
    refs.toolHint.textContent =
      isFlat && id === 'move'
        ? '拖拽平移 · 滚轮缩放 · 双击放大'
        : (tool?.hint ?? '')
  })
  app.events.on('details:change', ({ details }) => {
    const plate = details?.featureId ? plateById.get(details.featureId) : null
    app.highlightPlate(plate?.id ?? null)
    renderDetails(refs, details)
    renderPlateActions(refs, details, app, isFlat)
    if (plate) {
      openPlateModal(plate.id, details?.title ?? plate.name, details?.note)
    } else {
      closePlateModal()
    }
  })
  app.events.on('hover', ({ point, feature }) => {
    if (!point) {
      refs.coordReadout.textContent = ''
      return
    }
    const plateLayer = app.listLayers().find((layer) => layer.id === 'knowledge.构造板块')
    const plate = plateLayer?.visible ? plateAt(point) : null
    const label = feature
      ? feature.details.title
      : plate
        ? plate.name
        : app.land.isLand(point.lon, point.lat)
          ? '陆壳'
          : '洋壳'
    refs.coordReadout.textContent = `${formatLonLat(point)} · ${label}`
  })
  app.events.on('layers:change', () => renderLayerPanel(refs, app))
  app.events.on('viewpoint:change', () => syncViewpoint(refs, app))
  app.events.on('data:change', () => syncNotice(refs, app))

  refs.infoClose.addEventListener('click', () => {
    app.clearDetails()
    app.setSelection(null)
  })
  refs.noticeClose.addEventListener('click', () => {
    refs.notice.hidden = true
  })
  refs.layersButton.addEventListener('click', () => {
    setLayersOpen(refs, refs.layersPanel.hidden !== false)
  })
  refs.layersClose.addEventListener('click', () => {
    setLayersOpen(refs, false)
  })
  refs.layersPlates.addEventListener('click', () => {
    openPlateBrowser((info) => {
      app.setLayerVisible('knowledge.构造板块', true)
      renderLayerPanel(refs, app)
      if (!info.entry.location) return
      app.setInitialView(info.entry.location.lon, info.entry.location.lat)
      app.setSelection(info.entry.location)
      app.showDetails(featureForEntry(info.entry).details)
      app.zoom(isFlat ? 2.2 : 0.75)
      setLayersOpen(refs, false)
    })
  })
  document.addEventListener('pointerdown', (event) => {
    if (refs.layersPanel.hidden) return
    const target = event.target
    if (!(target instanceof Node)) return
    if (refs.layersPanel.contains(target) || refs.layersButton.contains(target)) return
    setLayersOpen(refs, false)
  })

  window.addEventListener('keydown', (event) => {
    const target = event.target
    if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
    if (event.key === 'Escape') {
      if (!refs.layersPanel.hidden) {
        setLayersOpen(refs, false)
        return
      }
      app.clearDetails()
      app.setSelection(null)
      return
    }
    const index = Number.parseInt(event.key, 10)
    if (!Number.isNaN(index) && index >= 1 && index <= tools.length) {
      app.setTool(tools[index - 1].id)
    }
  })
}

void boot()
