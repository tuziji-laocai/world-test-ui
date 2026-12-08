import './style.css'
import landJson from '../data/land-110m.json'
import { APP_CONFIG } from './config'
import { GlobeApp } from './core/app'
import { formatLonLat, type LandFile } from './core/geo'
import { graticuleLayer } from './layers/graticule'
import { plateBoundariesLayer } from './layers/plateBoundaries'
import { createMeasureTool } from './tools/measure'
import { moveTool, queryTool, selectTool } from './tools/builtin'
import { renderDetails } from './ui/details'
import { createLayout, type LayoutRefs } from './ui/layout'
import { renderToolbar, updateToolbar } from './ui/toolbar'
import { schematicViewpoint } from './viewpoints/schematic'

function showFatal(refs: LayoutRefs): void {
  const box = document.createElement('div')
  box.className = 'fatal'
  box.innerHTML =
    '<h2>无法启动 3D 地球</h2><p>当前浏览器没有可用的 WebGL。2D 降级视图计划在 v0.2 提供。</p>'
  refs.stage.append(box)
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

function renderLayerToggles(refs: LayoutRefs, app: GlobeApp): void {
  const layers = app.listLayers()
  const items = layers.map((layer) => {
    const label = document.createElement('label')
    label.className = 'layer-toggle'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.checked = layer.visible
    input.addEventListener('change', () => {
      app.setLayerVisible(layer.id, input.checked)
      syncLegend(refs, app)
    })
    const text = document.createElement('span')
    text.textContent = layer.title
    label.append(input, text)
    return label
  })
  refs.layerToggles.replaceChildren(...items)
  syncLegend(refs, app)
}

function syncLegend(refs: LayoutRefs, app: GlobeApp): void {
  const plate = app.listLayers().find((layer) => layer.id === 'plate-boundaries')
  refs.legend.hidden = !plate?.visible
}

function boot(): void {
  const root = document.querySelector<HTMLDivElement>('#app')
  if (!root) throw new Error('#app is missing')
  const refs = createLayout(root)

  let app: GlobeApp
  try {
    app = new GlobeApp({ container: refs.stage, land: landJson as unknown as LandFile })
  } catch (error) {
    console.error(error)
    showFatal(refs)
    return
  }

  app.registerLayer(graticuleLayer)
  app.registerLayer(plateBoundariesLayer)
  app.registerTool(moveTool)
  app.registerTool(selectTool)
  app.registerTool(queryTool)
  if (APP_CONFIG.showMeasureDemo) app.registerTool(createMeasureTool())
  app.registerViewpoint({
    ...schematicViewpoint,
    notice: APP_CONFIG.boundaryNotice || schematicViewpoint.notice,
  })
  app.setInitialView(APP_CONFIG.initialLongitude, APP_CONFIG.initialTilt)

  const tools = app.listTools()
  renderToolbar(refs.toolbar, tools, app.getActiveToolId(), (id) => app.setTool(id))
  refs.toolHint.textContent = tools.find((tool) => tool.id === app.getActiveToolId())?.hint ?? ''
  renderLayerToggles(refs, app)
  syncViewpoint(refs, app)
  syncNotice(refs, app)

  app.events.on('tool:change', ({ id }) => {
    updateToolbar(refs.toolbar, id)
    refs.toolHint.textContent = app.listTools().find((tool) => tool.id === id)?.hint ?? ''
  })
  app.events.on('details:change', ({ details }) => renderDetails(refs, details))
  app.events.on('hover', ({ point }) => {
    if (!point) {
      refs.coordReadout.textContent = ''
      return
    }
    const crust = app.land.isLand(point.lon, point.lat) ? '陆壳' : '洋壳'
    refs.coordReadout.textContent = `${formatLonLat(point)} · ${crust}`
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
  window.addEventListener('keydown', (event) => {
    const target = event.target
    if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
    if (event.key === 'Escape') {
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

boot()
