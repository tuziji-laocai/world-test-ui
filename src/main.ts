import './style.css'
import { GlobeApp } from './core/app'
import { formatLat, formatLon, formatLonLat, type LandFile } from './core/geo'
import { validatePlugin } from './core/plugin'
import { subsolarPoint } from './core/solar'
import { plugins } from './plugins'
import { renderDetails } from './ui/details'
import { createUiHost } from './ui/host'
import { createLayout, type LayoutRefs } from './ui/layout'
import { renderToolbar, updateToolbar } from './ui/toolbar'

function showFatal(
  refs: LayoutRefs,
  title = '无法启动 3D 地球',
  detail = '当前浏览器没有可用的 WebGL。2D 降级视图计划在 v0.2 提供。',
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

function renderLayerPanel(refs: LayoutRefs, app: GlobeApp): void {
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

function syncLegend(refs: LayoutRefs, app: GlobeApp): void {
  const plate = app.listLayers().find((layer) => layer.id === 'plate-boundaries')
  refs.legend.hidden = !plate?.visible
}

function syncViewpoint(refs: LayoutRefs, app: GlobeApp): void {
  const pack = app.getViewpoint()
  refs.dataBadge.textContent = pack?.scope === 'official' ? '官方标准地图' : '示意数据 · 非官方'
  refs.dataBadge.dataset.scope = pack?.scope ?? 'schematic'
  refs.sourceNote.textContent = pack?.source ?? ''
  refs.sourceNote.title = pack?.source ?? ''
}

function syncNotice(refs: LayoutRefs, app: GlobeApp): void {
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

  let app: GlobeApp
  try {
    app = new GlobeApp({ container: refs.stage, land: landJson })
  } catch (error) {
    console.error(error)
    showFatal(refs)
    return
  }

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
      plugin.setup({ app, ui })
      loaded += 1
    } catch (error) {
      console.error(`[plugins] ${plugin.id} failed to set up`, error)
    }
  }

  if (loaded === 0) {
    showFatal(refs, '没有加载到任何插件', '检查 src/plugins/*.plugin.ts 的默认导出与 setup()。')
    return
  }

  if (import.meta.env.DEV) {
    ;(window as unknown as { __TERRASHELL__?: GlobeApp }).__TERRASHELL__ = app
  }

  let currentSun = { lon: 0, lat: 0 }
  let currentDate = new Date()
  let playing = false
  let timer: number | null = null
  let lastTick = 0
  let speed = Number(refs.solarSpeed.value) || 1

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

  applyDate(new Date())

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

  const tools = app.listTools()
  renderToolbar(refs.toolbar, tools, app.getActiveToolId(), (id) => app.setTool(id))
  refs.toolHint.textContent = tools.find((tool) => tool.id === app.getActiveToolId())?.hint ?? ''
  renderLayerPanel(refs, app)
  syncViewpoint(refs, app)
  syncNotice(refs, app)

  app.events.on('tool:change', ({ id }) => {
    updateToolbar(refs.toolbar, id)
    refs.toolHint.textContent = app.listTools().find((tool) => tool.id === id)?.hint ?? ''
  })
  app.events.on('details:change', ({ details }) => renderDetails(refs, details))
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
