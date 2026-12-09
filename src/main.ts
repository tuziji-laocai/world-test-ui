import './style.css'
import { APP_CONFIG } from './config'
import { GlobeApp } from './core/app'
import type { MapBackend } from './core/backend'
import type { FlatMapApp } from './core/flatMap'
import { formatLat, formatLon, formatLonLat, type LandFile } from './core/geo'
import { validatePlugin } from './core/plugin'
import { subsolarPoint } from './core/solar'
import { plugins } from './plugins'
import { schematicViewpoint } from './viewpoints/schematic'
import { renderDetails } from './ui/details'
import { createUiHost } from './ui/host'
import { createLayout, type LayoutRefs } from './ui/layout'
import { closePlateModal, hasPlate, openPlateModal } from './ui/plateModal'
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

function renderLayerPanel(refs: LayoutRefs, app: MapBackend): void {
  const layers = app.listLayers()
  refs.layersCount.textContent = String(layers.length)
  const items = layers.map((layer) => {
    const item = document.createElement('label')
    item.className = 'layer-item'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = layer.visible
    input.addEventListener('change', () => {
      app.setLayerVisible(layer.id, input.checked)
      syncLegend(refs, app)
    })
    const dot = document.createElement('span')
    dot.className = 'layer-dot'
    dot.style.background = layer.color ?? '#9fb8cf'
    const text = document.createElement('span')
    text.textContent = layer.title
    item.append(input, dot, text)
    return item
  })
  refs.layersList.replaceChildren(...items)
  syncLegend(refs, app)
}

function setLayersOpen(refs: LayoutRefs, open: boolean): void {
  refs.layersPanel.hidden = !open
  refs.layersButton.setAttribute('aria-expanded', String(open))
}

function syncLegend(refs: LayoutRefs, app: MapBackend): void {
  const plate = app.listLayers().find((layer) => layer.id === 'plate-boundaries')
  refs.legend.hidden = !plate?.visible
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
    renderDetails(refs, details)
    if (details?.featureId && hasPlate(details.featureId)) {
      openPlateModal(details.featureId, details.title, details.note)
    } else {
      closePlateModal()
    }
  })
  app.events.on('hover', ({ point, feature }) => {
    if (!point) {
      refs.coordReadout.textContent = ''
      return
    }
    const label = feature
      ? feature.details.title
      : app.land.isLand(point.lon, point.lat)
        ? '陆壳'
        : '洋壳'
    refs.coordReadout.textContent = `${formatLonLat(point)} · ${label}`
  })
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
