import { knowledgePacks } from '../knowledge/packs'
import { plateAt, plateCatalog } from '../plates/catalog'
import { BOUNDARY_STYLES, boundaryFeature, boundaryFile } from '../plates/boundaries'
import { earthquakeFeature, quakeColor, quakeRadius, volcanoFeature, loadQuakePoints, loadVolcanoPoints, QUAKE_COUNT, VOLCANO_COUNT } from '../layers/events'
import { ageColor, ageFeature, faultColor, faultFeature, loadAgeLines, loadFaultLines, FAULT_COUNT, AGE_COUNT } from '../layers/lineData'
import { CURRENT_COUNT, currentColor, currentFeature, loadCurrents } from '../layers/currents'
import { currentFieldFeature, loadCurrentField, sampleCurrentField, speedColor, type CurrentFieldFrame } from '../layers/currentField'
import { buildSstCanvas, loadSstField, type SstFrame } from '../layers/sstField'
import { featureForEntry } from '../knowledge/feature'
import type { KnowledgeEntry, Position } from '../knowledge/types'
import { moveTool, queryTool, selectTool } from '../tools/builtin'
import type { LayerSummary, MapBackend } from './backend'
import { Emitter } from './events'
import {
  LandIndex,
  clampLat,
  normalizeLon,
  type LandFile,
  type LonLat,
} from './geo'
import { describePlace } from './place'
import type {
  DetailsModel,
  MapFeature,
  PointerSample,
  ToolHost,
  ToolPlugin,
} from './types'
import type { ViewpointPack } from './viewpoint'

interface FlatLayer {
  id: string
  title: string
  visible: boolean
  color: string
  kind: 'graticule' | 'plates' | 'knowledge' | 'terrain' | 'events' | 'lines' | 'currents' | 'field' | 'sst'
  group?: string
  source?: string
  license?: string
  updated?: string
  count?: number
  entries?: KnowledgeEntry[]
  events?: Array<{ lon: number; lat: number }>
  eventFeature?: (index: number) => MapFeature
  eventColor?: (index: number) => string
  eventRadius?: (index: number) => number
  lineData?: Array<{ points: number[]; color: string; feature: MapFeature; label?: string; major?: boolean }>
  fieldFrame?: CurrentFieldFrame
  fieldFrames?: Map<string, CurrentFieldFrame>
  sstFrame?: SstFrame
  sstCanvas?: HTMLCanvasElement
  sstFrames?: Map<string, SstFrame>
  times?: string[]
  time?: string
  loader?: () => Promise<void>
  loaded?: boolean
  loading?: boolean
}

const OCEAN = '#07141f'
const LAND = '#cba86c'
const COAST = 'rgba(255, 233, 184, 0.22)'
const GRATICULE = 'rgba(159, 210, 255, 0.16)'

const DEG = Math.PI / 180

function insideRing(lon: number, lat: number, ring: Position[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    if (yi > lat !== yj > lat) {
      const x = ((xj - xi) * (lat - yi)) / (yj - yi) + xi
      if (lon < x) inside = !inside
    }
  }
  return inside
}

function segmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax
  const dy = by - ay
  const lengthSq = dx * dx + dy * dy
  if (lengthSq === 0) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

export interface FlatMapOptions {
  container: HTMLElement
  land: LandFile
  viewpoint: ViewpointPack
}

/**
 * Canvas 2D fallback for environments without WebGL. It keeps the same shell,
 * solar controls, layer panel, select/query tools and knowledge data, but
 * renders an equirectangular map instead of a sphere.
 */
export class FlatMapApp implements MapBackend {
  readonly events = new Emitter()
  readonly land: LandIndex

  private readonly container: HTMLElement
  private readonly canvas: HTMLCanvasElement
  private readonly context: CanvasRenderingContext2D
  private readonly shadeCanvas: HTMLCanvasElement
  private readonly shadeContext: CanvasRenderingContext2D
  private readonly viewpoint: ViewpointPack
  private readonly tools = new Map<string, ToolPlugin>()
  private readonly layers = new Map<string, FlatLayer>()
  private readonly resizeObserver: ResizeObserver
  private readonly host: ToolHost
  private readonly pointers = new Map<number, { x: number; y: number }>()

  private activeTool: ToolPlugin | null = null
  private selection: LonLat | null = null
  private selectedPlateId: string | null = null
  private terrainImage: HTMLImageElement | null = null
  private sun: LonLat | null = null
  private shadeDirty = true
  private view = { lon: 0, lat: 0, zoom: 1 }
  private baseScale = 1
  private width = 1
  private height = 1
  private dpr = 1
  private frame = 0
  private disposed = false
  private drag = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pointerId: -1,
  }
  private pinch: { distance: number; zoom: number } | null = null

  constructor(options: FlatMapOptions) {
    this.container = options.container
    this.land = new LandIndex(options.land)
    this.viewpoint = options.viewpoint

    this.canvas = document.createElement('canvas')
    this.canvas.className = 'flat-canvas'
    this.canvas.style.touchAction = 'none'
    this.canvas.setAttribute('role', 'img')
    this.canvas.setAttribute('aria-label', '二维世界地图')
    this.container.append(this.canvas)

    const context = this.canvas.getContext('2d')
    if (!context) throw new Error('2D canvas is unavailable')
    this.context = context

    this.shadeCanvas = document.createElement('canvas')
    this.shadeCanvas.width = 512
    this.shadeCanvas.height = 256
    const shadeContext = this.shadeCanvas.getContext('2d')
    if (!shadeContext) throw new Error('2D shading canvas is unavailable')
    this.shadeContext = shadeContext

    const terrainLayer: FlatLayer = {
      id: 'terrain',
      title: '地形 / 海深',
      visible: false,
      color: '#4f8f9e',
      kind: 'terrain',
      group: '底图',
      source: 'NOAA ETOPO1 (0.25° downsampled)',
      license: 'NOAA / U.S. Government public domain',
      updated: '2026-12',
      count: 1,
    }
    terrainLayer.loader = () => this.loadTerrainImage()
    this.layers.set('terrain', terrainLayer)
    this.layers.set('graticule', {
      id: 'graticule',
      title: '经纬网',
      visible: true,
      color: '#6fc2ff',
      kind: 'graticule',
      group: '底图',
      source: '程序生成 · WGS84 经纬网',
    })
    this.layers.set('plate-boundaries', {
      id: 'plate-boundaries',
      title: '板块边界',
      visible: false,
      color: '#9fb8cf',
      kind: 'plates',
      group: '构造',
      source: 'PB2002 板块边界（Bird 2003）',
      license: 'ODC-BY 1.0',
      updated: '2026-12',
      count: boundaryFile.segments.length,
    })
    for (const error of knowledgePacks.errors) console.warn('[knowledge]', error)
    for (const group of knowledgePacks.groups) {
      this.layers.set(`knowledge.${group.category}`, {
        id: `knowledge.${group.category}`,
        title:
          group.category === '地勘'
            ? '火山地震带（示例）'
            : group.category === '海洋地理'
              ? '海洋知识（示例）'
              : group.category,
        visible: false,
        color: group.color,
        kind: 'knowledge',
        group:
          group.category === '构造板块' || group.category === '地勘'
            ? '构造'
            : group.category === '人文地理'
              ? '人文'
              : group.category === '海洋地理'
                ? '海洋'
                : group.category === '自然地理'
                  ? '自然'
                  : '其他',
        source: 'data/knowledge/*.json 示例数据包',
        count: group.entries.length,
        entries: group.entries,
      })
    }

    const quakeLayer: FlatLayer = {
      id: 'earthquakes',
      title: '地震',
      visible: false,
      color: '#ffb06b',
      kind: 'events',
      group: '构造',
      source: 'USGS Earthquake Catalog, M6.0+ 1970–2026',
      license: 'USGS public domain',
      updated: '2026-12',
      count: QUAKE_COUNT,
    }
    quakeLayer.loader = async () => {
      const points = await loadQuakePoints()
      quakeLayer.events = points
      quakeLayer.eventFeature = (index) => earthquakeFeature(points[index], index)
      quakeLayer.eventColor = (index) => quakeColor(points[index].depth)
      quakeLayer.eventRadius = (index) => quakeRadius(points[index].mag)
    }
    this.layers.set('earthquakes', quakeLayer)

    const volcanoLayer: FlatLayer = {
      id: 'volcanoes',
      title: '火山',
      visible: false,
      color: '#ff4d4d',
      kind: 'events',
      group: '构造',
      source: 'Smithsonian Global Volcanism Program, Holocene volcanoes',
      license: 'Smithsonian GVP terms / citation',
      updated: '2026-12',
      count: VOLCANO_COUNT,
    }
    volcanoLayer.loader = async () => {
      const points = await loadVolcanoPoints()
      volcanoLayer.events = points
      volcanoLayer.eventFeature = (index) => volcanoFeature(points[index], index)
      volcanoLayer.eventColor = () => '#ff4d4d'
      volcanoLayer.eventRadius = () => 4.5
    }
    this.layers.set('volcanoes', volcanoLayer)

    const faultLayer: FlatLayer = {
      id: 'faults',
      title: '活动断层（主要）',
      visible: false,
      color: '#ff6b5c',
      kind: 'lines',
      group: '构造',
      source: 'GEM Global Active Faults (harmonized), >=50 km, 2026 snapshot',
      license: 'CC BY-SA 4.0',
      updated: '2026-12',
      count: FAULT_COUNT,
    }
    faultLayer.loader = async () => {
      const lines = await loadFaultLines()
      faultLayer.lineData = lines.map((line, index) => ({
        points: line.points,
        color: faultColor(line.slip),
        feature: faultFeature(line, index),
      }))
    }
    this.layers.set('faults', faultLayer)

    const ageLayer: FlatLayer = {
      id: 'seafloor-age',
      title: '洋壳年龄',
      visible: false,
      color: '#ff9a5c',
      kind: 'lines',
      group: '海洋',
      source: 'EarthByte present-day seafloor age isochrons (Seton et al., 2020; Zenodo 6782543)',
      license: 'CC BY 4.0',
      updated: '2026-12',
      count: AGE_COUNT,
    }
    ageLayer.loader = async () => {
      const lines = await loadAgeLines()
      ageLayer.lineData = lines.map((line, index) => ({
        points: line.points,
        color: ageColor(line.age),
        feature: ageFeature(line, index),
      }))
    }
    this.layers.set('seafloor-age', ageLayer)

    const currentLayer: FlatLayer = {
      id: 'currents',
      title: '主要洋流',
      visible: false,
      color: '#ff8a5c',
      kind: 'currents',
      group: '海洋',
      source: 'NOAA Ocean Service / PMEL major surface currents, simplified schematic',
      license: 'NOAA public domain; paths simplified by TerraShell',
      updated: '2026-12',
      count: CURRENT_COUNT,
    }
    currentLayer.loader = async () => {
      const lines = await loadCurrents()
      currentLayer.lineData = lines.map((line, index) => ({
        points: line.points,
        color: currentColor(line.kind),
        feature: currentFeature(line, index),
        label: line.name,
        major: line.major,
      }))
    }
    this.layers.set('currents', currentLayer)

    const fieldLayer: FlatLayer = {
      id: 'current-field',
      title: 'HYCOM 流场',
      visible: false,
      color: '#64d3c0',
      kind: 'field',
      group: '海洋',
      source: 'HYCOM ESPC-D-V02 全球 1/12° 表层流场，降采样至 0.48°',
      license: 'NOAA HYCOM / NRL, public domain',
      updated: '2026-12-14 12Z',
      count: 1,
    }
    fieldLayer.loader = async () => {
      const frame = await loadCurrentField()
      fieldLayer.fieldFrame = frame
      fieldLayer.times = frame.manifest.times ?? (frame.manifest.frames ? Object.keys(frame.manifest.frames) : [frame.manifest.time])
      fieldLayer.time = frame.time
      fieldLayer.fieldFrames = new Map([[frame.time, frame]])
    }
    this.layers.set('current-field', fieldLayer)

    const sstLayer: FlatLayer = {
      id: 'sst-field',
      title: '海表温度（SST）',
      visible: false,
      color: '#e48f4c',
      kind: 'sst',
      group: '海洋',
      source: 'NOAA OISST v2.1 daily 0.25° AVHRR-only, downsampled to 0.5°',
      license: 'NOAA / NCEI, public domain',
      updated: '2026-12-14 12Z',
      count: 1,
    }
    sstLayer.loader = async () => {
      const frame = await loadSstField()
      sstLayer.sstFrame = frame
      sstLayer.sstCanvas = buildSstCanvas(frame)
      sstLayer.times = frame.manifest.times ?? (frame.manifest.frames ? Object.keys(frame.manifest.frames) : [frame.manifest.time])
      sstLayer.time = frame.time
      sstLayer.sstFrames = new Map([[frame.time, frame]])
    }
    this.layers.set('sst-field', sstLayer)

    this.host = {
      pick: (x, y) => this.pick(x, y),
      describePlace: (point) => this.describePlace(point),
      orbit: (dx, dy) => this.orbit(dx, dy),
      zoom: (factor) => this.zoom(factor),
      setSelection: (point) => this.setSelection(point),
      getSelection: () => this.selection,
      showDetails: (details) => this.showDetails(details),
      clearDetails: () => this.clearDetails(),
      addOverlay: () => undefined,
      removeOverlay: () => undefined,
      setStatus: (text) => this.events.emit('status', { text }),
      requestRender: () => this.scheduleDraw(),
    }

    for (const tool of [moveTool, selectTool, queryTool]) {
      this.tools.set(tool.id, tool)
    }
    this.setTool('move')

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointercancel', this.onPointerUp)
    this.canvas.addEventListener('pointerleave', this.onPointerLeave)
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false })
    this.canvas.addEventListener('dblclick', this.onDoubleClick)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.container)
    this.resize()
    if (window.innerWidth < 700) this.view.zoom = 2
    this.scheduleDraw()
  }

  listTools(): ToolPlugin[] {
    return [...this.tools.values()]
  }

  getActiveToolId(): string | null {
    return this.activeTool?.id ?? null
  }

  setTool(id: string): void {
    const tool = this.tools.get(id)
    if (!tool) throw new Error(`Unknown tool: ${id}`)
    if (tool === this.activeTool) return
    this.activeTool?.onDeactivate?.(this.host)
    this.activeTool = tool
    tool.onActivate?.(this.host)
    this.canvas.style.cursor = tool.cursor ?? 'default'
    this.events.emit('tool:change', { id: tool.id })
    this.events.emit('status', { text: tool.hint })
  }

  listLayers(): LayerSummary[] {
    return [...this.layers.values()].map((layer) => ({
      id: layer.id,
      title: layer.title,
      visible: layer.visible,
      color: layer.color,
      count: layer.count,
      loading: layer.loading,
      times: layer.times,
      time: layer.time,
      group: layer.group,
      source: layer.source,
      license: layer.license,
      updated: layer.updated,
    }))
  }

  setLayerVisible(id: string, visible: boolean): void {
    const layer = this.layers.get(id)
    if (!layer) return
    layer.visible = visible
    if (visible && layer.loader && !layer.loaded && !layer.loading) {
      void this.loadFlatLayer(layer)
    }
    this.scheduleDraw()
  }

  private async loadFlatLayer(layer: FlatLayer): Promise<void> {
    layer.loading = true
    this.events.emit('layers:change', { id: layer.id, loading: true })
    try {
      await layer.loader?.()
      layer.loaded = true
    } catch (error) {
      console.error(`[layer] ${layer.id} failed to load`, error)
    } finally {
      layer.loading = false
      this.events.emit('layers:change', { id: layer.id, loading: false })
      this.scheduleDraw()
    }
  }

  setLayerTime(id: string, time: string): void {
    const layer = this.layers.get(id)
    if (!layer || (layer.kind !== 'field' && layer.kind !== 'sst') || layer.time === time) return
    layer.loading = true
    this.events.emit('layers:change', { id, loading: true })
    void (async () => {
      try {
        if (layer.kind === 'field') {
          const cached = layer.fieldFrames?.get(time)
          const frame = cached ?? (await loadCurrentField(time))
          layer.fieldFrame = frame
          layer.time = frame.time
          if (!layer.fieldFrames) layer.fieldFrames = new Map()
          layer.fieldFrames.set(frame.time, frame)
          layer.times = frame.manifest.times ?? (frame.manifest.frames ? Object.keys(frame.manifest.frames) : [frame.manifest.time])
        } else {
          const cached = layer.sstFrames?.get(time)
          const frame = cached ?? (await loadSstField(time))
          layer.sstFrame = frame
          layer.sstCanvas = buildSstCanvas(frame)
          layer.time = frame.time
          if (!layer.sstFrames) layer.sstFrames = new Map()
          layer.sstFrames.set(frame.time, frame)
          layer.times = frame.manifest.times ?? (frame.manifest.frames ? Object.keys(frame.manifest.frames) : [frame.manifest.time])
        }
      } catch (error) {
        console.error(`[layer] ${id} failed to change time`, error)
      } finally {
        layer.loading = false
        this.events.emit('layers:change', { id, loading: false })
        this.scheduleDraw()
      }
    })()
  }

  setSelection(point: LonLat | null): void {
    this.selection = point
    this.events.emit('selection:change', { point })
    this.scheduleDraw()
  }

  highlightPlate(id: string | null): void {
    this.selectedPlateId = id
    this.scheduleDraw()
  }

  showDetails(details: DetailsModel): void {
    this.events.emit('details:change', { details })
  }

  clearDetails(): void {
    this.events.emit('details:change', { details: null })
  }

  describePlace(point: LonLat): DetailsModel {
    return describePlace(point, this.land)
  }

  getViewpoint(): ViewpointPack | null {
    return this.viewpoint
  }

  pick(clientX: number, clientY: number): LonLat | null {
    const rect = this.canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    if (x < 0 || y < 0 || x > this.width || y > this.height) return null
    const scale = this.scale()
    const lon = normalizeLon(this.view.lon + (x - this.width / 2) / scale)
    const lat = this.view.lat + (this.height / 2 - y) / scale
    if (lat < -90 || lat > 90) return null
    return { lon, lat }
  }

  orbit(dx: number, dy: number): void {
    const scale = this.scale()
    this.view.lon = normalizeLon(this.view.lon - dx / scale)
    this.view.lat = clampLat(this.view.lat + dy / scale)
    this.scheduleDraw()
  }

  zoom(factor: number): void {
    this.view.zoom = Math.max(1, Math.min(8, this.view.zoom * factor))
    this.scheduleDraw()
  }

  setInitialView(lon: number, tiltDeg = 0): void {
    this.view.lon = normalizeLon(lon)
    this.view.lat = clampLat(tiltDeg)
    this.scheduleDraw()
  }

  setSunAt(point: LonLat): void {
    this.sun = { ...point }
    this.shadeDirty = true
    this.scheduleDraw()
  }

  project(point: LonLat): { x: number; y: number; visible: boolean } {
    const local = this.projectLocal(point)
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: local.x + rect.left,
      y: local.y + rect.top,
      visible: local.visible,
    }
  }

  private projectLocal(point: LonLat): { x: number; y: number; visible: boolean } {
    const scale = this.scale()
    const x = this.width / 2 + normalizeLon(point.lon - this.view.lon) * scale
    const y = this.height / 2 - (point.lat - this.view.lat) * scale
    return {
      x,
      y,
      visible: x >= 0 && x <= this.width && y >= 0 && y <= this.height,
    }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave)
    this.canvas.removeEventListener('wheel', this.onWheel)
    this.canvas.removeEventListener('dblclick', this.onDoubleClick)
    this.canvas.remove()
    this.events.clear()
  }

  /* ---------------------------------------------------------------- */
  /* Rendering                                                        */
  /* ---------------------------------------------------------------- */

  private scale(): number {
    return this.baseScale * this.view.zoom
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect()
    this.width = Math.max(1, rect.width)
    this.height = Math.max(1, rect.height)
    this.dpr = Math.min(3, window.devicePixelRatio || 1)
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr))
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr))
    this.baseScale = Math.min(this.width / 360, this.height / 180)
    this.scheduleDraw()
  }

  private scheduleDraw(): void {
    if (this.frame !== 0 || this.disposed) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      this.render()
    })
  }

  private render(): void {
    const ctx = this.context
    const scale = this.scale()
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.width, this.height)
    ctx.fillStyle = OCEAN
    ctx.fillRect(0, 0, this.width, this.height)

    this.drawLand(ctx, scale)
    this.drawTerrain(ctx, scale)
    this.drawSst(ctx, scale)
    this.drawPlateRegions(ctx, scale)
    this.drawGraticule(ctx, scale)
    this.drawPlates(ctx, scale)
    this.drawLineLayers(ctx, scale)
    this.drawField(ctx, scale)
    this.drawKnowledge(ctx, scale)
    this.drawEvents(ctx)
    this.drawShade(ctx, scale)
    this.drawSun(ctx)
    this.drawSelection(ctx)
  }

  private traceFlat(
    ctx: CanvasRenderingContext2D,
    points: Float64Array,
    scale: number,
    close: boolean,
    offset = 0,
  ): void {
    if (points.length < 4) return
    ctx.beginPath()
    let previousLon = points[0]
    let unwrapped = previousLon
    for (let i = 0; i < points.length; i += 2) {
      const lon = points[i]
      const lat = points[i + 1]
      if (i > 0) {
        let delta = lon - previousLon
        if (delta > 180) delta -= 360
        else if (delta < -180) delta += 360
        unwrapped += delta
      }
      const px = this.width / 2 + (unwrapped - this.view.lon) * scale + offset
      const py = this.height / 2 - (lat - this.view.lat) * scale
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
      previousLon = lon
    }
    if (close) ctx.closePath()
  }

  private tracePolyline(
    ctx: CanvasRenderingContext2D,
    points: Position[],
    scale: number,
    close: boolean,
    offset = 0,
  ): void {
    if (points.length < 2) return
    ctx.beginPath()
    let previousLon = points[0][0]
    let unwrapped = previousLon
    for (let i = 0; i < points.length; i += 1) {
      const lon = points[i][0]
      const lat = points[i][1]
      if (i > 0) {
        let delta = lon - previousLon
        if (delta > 180) delta -= 360
        else if (delta < -180) delta += 360
        unwrapped += delta
      }
      const px = this.width / 2 + (unwrapped - this.view.lon) * scale + offset
      const py = this.height / 2 - (lat - this.view.lat) * scale
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
      previousLon = lon
    }
    if (close) ctx.closePath()
  }

  private drawWithCopies(
    scale: number,
    trace: (offset: number) => void,
    paint: () => void,
  ): void {
    const worldWidth = 360 * scale
    for (const offset of [-worldWidth, 0, worldWidth]) {
      trace(offset)
      paint()
    }
  }

  private drawLand(ctx: CanvasRenderingContext2D, scale: number): void {
    ctx.fillStyle = LAND
    ctx.strokeStyle = COAST
    ctx.lineWidth = 1
    ctx.lineJoin = 'round'
    for (const ring of this.land.rings) {
      const points = ring.points
      if (points.length < 6) continue
      this.drawWithCopies(
        scale,
        (offset) => this.traceFlat(ctx, points, scale, true, offset),
        () => {
          ctx.fill()
          ctx.stroke()
        },
      )
    }
  }

  private loadTerrainImage(): Promise<void> {
    if (this.terrainImage) return Promise.resolve()
    return new Promise((resolve, reject) => {
      const image = new Image()
      image.decoding = 'async'
      image.onload = () => {
        this.terrainImage = image
        resolve()
      }
      image.onerror = () => reject(new Error('Terrain image failed to load'))
      image.src = new URL('../../data/terrain.jpg', import.meta.url).href
    })
  }

  private drawTerrain(ctx: CanvasRenderingContext2D, scale: number): void {
    const layer = this.layers.get('terrain')
    if (!layer?.visible || !this.terrainImage) return
    const worldWidth = 360 * scale
    const worldHeight = 180 * scale
    const left = this.width / 2 + normalizeLon(-180 - this.view.lon) * scale
    const top = this.height / 2 - (90 - this.view.lat) * scale
    ctx.save()
    ctx.globalAlpha = 0.62
    ctx.imageSmoothingEnabled = true
    for (const offset of [-worldWidth, 0, worldWidth]) {
      ctx.drawImage(this.terrainImage, left + offset, top, worldWidth, worldHeight)
    }
    ctx.restore()
  }

  private drawEvents(ctx: CanvasRenderingContext2D): void {
    for (const layer of this.layers.values()) {
      if (layer.kind !== 'events' || !layer.visible || !layer.events) continue
      const buckets = new Map<string, Array<{ x: number; y: number; radius: number }>>()
      for (let index = 0; index < layer.events.length; index += 1) {
        const point = layer.events[index]
        const projected = this.projectLocal(point)
        if (!projected.visible) continue
        const color = layer.eventColor?.(index) ?? layer.color
        const radius = layer.eventRadius?.(index) ?? 3
        const bucket = buckets.get(color) ?? []
        bucket.push({ x: projected.x, y: projected.y, radius })
        buckets.set(color, bucket)
      }
      for (const [color, points] of buckets) {
        ctx.fillStyle = color
        ctx.globalAlpha = 0.78
        ctx.beginPath()
        for (const point of points) {
          ctx.moveTo(point.x + point.radius, point.y)
          ctx.arc(point.x, point.y, point.radius, 0, Math.PI * 2)
        }
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
  }

  private drawSst(ctx: CanvasRenderingContext2D, scale: number): void {
    const layer = this.layers.get('sst-field')
    if (!layer?.visible || !layer.sstCanvas) return
    const worldWidth = 360 * scale
    const worldHeight = 180 * scale
    const left = this.width / 2 + normalizeLon(-180 - this.view.lon) * scale
    const top = this.height / 2 - (90 - this.view.lat) * scale
    ctx.save()
    ctx.globalAlpha = 0.58
    ctx.imageSmoothingEnabled = true
    for (const offset of [-worldWidth, 0, worldWidth]) {
      ctx.drawImage(layer.sstCanvas, left + offset, top, worldWidth, worldHeight)
    }
    ctx.restore()
  }

  private drawPlateRegions(ctx: CanvasRenderingContext2D, scale: number): void {
    const layer = this.layers.get('knowledge.构造板块')
    if (!layer?.visible) return
    const ordered = [...plateCatalog].sort((a, b) => {
      if (a.id === this.selectedPlateId) return 1
      if (b.id === this.selectedPlateId) return -1
      return 0
    })
    for (const info of ordered) {
      const selected = info.id === this.selectedPlateId
      const fill = selected
        ? 'rgba(255, 224, 138, 0.3)'
        : info.meta.major
          ? 'rgba(183, 155, 255, 0.14)'
          : 'rgba(127, 214, 193, 0.09)'
      const line = selected
        ? '#ffe08a'
        : info.meta.major
          ? 'rgba(183, 155, 255, 0.52)'
          : 'rgba(127, 214, 193, 0.42)'
      ctx.fillStyle = fill
      ctx.strokeStyle = line
      ctx.lineWidth = selected ? 2.4 : 1
      for (const ring of info.polygon.rings) {
        const points: Position[] = []
        for (let i = 0; i < ring.length; i += 2) {
          points.push([ring[i] * 0.1, ring[i + 1] * 0.1])
        }
        this.drawWithCopies(
          scale,
          (offset) => this.tracePolyline(ctx, points, scale, true, offset),
          () => {
            ctx.fill()
            ctx.stroke()
          },
        )
      }
    }

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '600 11px "PingFang SC", "Noto Sans SC", system-ui, sans-serif'
    for (const info of plateCatalog.filter((item) => item.meta.major)) {
      if (!info.entry.location) continue
      const point = this.projectLocal(info.entry.location)
      if (!point.visible) continue
      const selected = info.id === this.selectedPlateId
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(4, 10, 18, 0.75)'
      ctx.strokeText(info.name, point.x, point.y)
      ctx.fillStyle = selected ? '#ffe08a' : '#e8dcff'
      ctx.fillText(info.name, point.x, point.y)
    }
  }

  private drawGraticule(ctx: CanvasRenderingContext2D, scale: number): void {
    const layer = this.layers.get('graticule')
    if (!layer?.visible) return
    ctx.strokeStyle = GRATICULE
    ctx.lineWidth = 1
    for (let lat = -60; lat <= 60; lat += 30) {
      const points: Position[] = []
      for (let lon = -180; lon <= 180; lon += 3) points.push([lon, lat])
      this.drawWithCopies(
        scale,
        (offset) => this.tracePolyline(ctx, points, scale, false, offset),
        () => ctx.stroke(),
      )
    }
    for (let lon = -180; lon < 180; lon += 30) {
      const points: Position[] = []
      for (let lat = -90; lat <= 90; lat += 3) points.push([lon, lat])
      this.drawWithCopies(
        scale,
        (offset) => this.tracePolyline(ctx, points, scale, false, offset),
        () => ctx.stroke(),
      )
    }
  }

  private drawPlates(ctx: CanvasRenderingContext2D, scale: number): void {
    const layer = this.layers.get('plate-boundaries')
    if (!layer?.visible) return
    ctx.lineWidth = 1.5
    for (const segment of boundaryFile.segments) {
      const style = BOUNDARY_STYLES[segment.type] ?? BOUNDARY_STYLES.other
      ctx.strokeStyle = style.color
      const points = Float64Array.from(segment.points)
      this.drawWithCopies(
        scale,
        (offset) => this.traceFlat(ctx, points, scale, false, offset),
        () => ctx.stroke(),
      )
    }
  }

  private traceSmoothFlat(
    ctx: CanvasRenderingContext2D,
    points: Float64Array,
    scale: number,
    offset = 0,
  ): void {
    if (points.length < 4) return
    const screen: Array<{ x: number; y: number }> = []
    let previousLon = points[0]
    let unwrapped = previousLon
    for (let i = 0; i < points.length; i += 2) {
      const lon = points[i]
      const lat = points[i + 1]
      if (i > 0) {
        let delta = lon - previousLon
        if (delta > 180) delta -= 360
        else if (delta < -180) delta += 360
        unwrapped += delta
      }
      screen.push({
        x: this.width / 2 + (unwrapped - this.view.lon) * scale + offset,
        y: this.height / 2 - (lat - this.view.lat) * scale,
      })
      previousLon = lon
    }
    if (screen.length < 2) return
    ctx.beginPath()
    ctx.moveTo(screen[0].x, screen[0].y)
    if (screen.length === 2) {
      ctx.lineTo(screen[1].x, screen[1].y)
      return
    }
    for (let i = 1; i < screen.length - 1; i += 1) {
      const current = screen[i]
      const next = screen[i + 1]
      ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2)
    }
    const last = screen[screen.length - 1]
    ctx.lineTo(last.x, last.y)
  }

  private drawCurrentArrows(
    ctx: CanvasRenderingContext2D,
    points: Float64Array,
    scale: number,
  ): void {
    if (points.length < 4) return
    const screen: Array<{ x: number; y: number }> = []
    let previousLon = points[0]
    let unwrapped = previousLon
    for (let i = 0; i < points.length; i += 2) {
      const lon = points[i]
      const lat = points[i + 1]
      if (i > 0) {
        let delta = lon - previousLon
        if (delta > 180) delta -= 360
        else if (delta < -180) delta += 360
        unwrapped += delta
      }
      screen.push({
        x: this.width / 2 + (unwrapped - this.view.lon) * scale,
        y: this.height / 2 - (lat - this.view.lat) * scale,
      })
      previousLon = lon
    }
    const lengths: number[] = []
    let total = 0
    for (let i = 1; i < screen.length; i += 1) {
      const length = Math.hypot(screen[i].x - screen[i - 1].x, screen[i].y - screen[i - 1].y)
      lengths.push(length)
      total += length
    }
    if (total < 40) return
    const worldWidth = 360 * scale
    ctx.fillStyle = '#f4fbff'
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)'
    ctx.lineWidth = 1
    ctx.globalAlpha = 1
    for (const fraction of [0.24, 0.5, 0.76]) {
      let target = total * fraction
      let index = 0
      while (index < lengths.length - 1 && target > lengths[index]) {
        target -= lengths[index]
        index += 1
      }
      const from = screen[index]
      const to = screen[index + 1] ?? screen[index]
      const segmentLength = Math.max(1, lengths[index] ?? 1)
      const ratio = Math.min(1, target / segmentLength)
      const x = from.x + (to.x - from.x) * ratio
      const y = from.y + (to.y - from.y) * ratio
      const angle = Math.atan2(to.y - from.y, to.x - from.x)
      const size = 7
      for (const offset of [-worldWidth, 0, worldWidth]) {
        ctx.beginPath()
        ctx.moveTo(x + offset, y)
        ctx.lineTo(
          x + offset - size * Math.cos(angle - Math.PI / 6),
          y - size * Math.sin(angle - Math.PI / 6),
        )
        ctx.lineTo(
          x + offset - size * Math.cos(angle + Math.PI / 6),
          y - size * Math.sin(angle + Math.PI / 6),
        )
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    }
  }

  private drawCurrentLabels(
    ctx: CanvasRenderingContext2D,
    layer: FlatLayer,
    scale: number,
    boxes: Array<{ x: number; y: number; w: number; h: number }>,
  ): void {
    if (!layer.lineData) return
    ctx.font = '9px "PingFang SC", "Noto Sans SC", sans-serif'
    ctx.textBaseline = 'middle'
    for (const line of layer.lineData) {
      if (!line.label) continue
      if (!line.major && scale < 5) continue
      const points = line.points
      const n = points.length
      const mid = Math.floor(n / 4) * 2
      const lon = normalizeLon(points[mid] - this.view.lon)
      const lat = points[mid + 1]
      const x = this.width / 2 + lon * scale + 7
      const y = this.height / 2 - (lat - this.view.lat) * scale - 11
      const width = ctx.measureText(line.label).width + 10
      const height = 14
      if (x < 4 || y < 4 || x + width > this.width - 4) continue
      if (boxes.some((box) => x < box.x + box.w + 3 && x + width > box.x - 3 && y < box.y + box.h + 2 && y + height > box.y - 2)) {
        continue
      }
      boxes.push({ x, y, w: width, h: height })
      ctx.fillStyle = 'rgba(3, 11, 20, 0.78)'
      ctx.fillRect(x, y, width, height)
      ctx.fillStyle = line.color
      ctx.fillRect(x, y, 2, height)
      ctx.fillStyle = '#dff3ff'
      ctx.fillText(line.label, x + 6, y + height / 2 + 0.5)
    }
  }

  private drawLineLayers(ctx: CanvasRenderingContext2D, scale: number): void {
    for (const layer of this.layers.values()) {
      if ((layer.kind !== 'lines' && layer.kind !== 'currents') || !layer.visible || !layer.lineData) continue
      const isCurrent = layer.kind === 'currents'
      const labelBoxes: Array<{ x: number; y: number; w: number; h: number }> = []
      for (const line of layer.lineData) {
        const points = Float64Array.from(line.points)
        ctx.strokeStyle = line.color
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        if (isCurrent) {
          ctx.globalAlpha = 0.1
          ctx.lineWidth = 7
          this.drawWithCopies(
            scale,
            (offset) => this.traceSmoothFlat(ctx, points, scale, offset),
            () => ctx.stroke(),
          )
          ctx.globalAlpha = 0.96
          ctx.lineWidth = 2.2
          this.drawWithCopies(
            scale,
            (offset) => this.traceSmoothFlat(ctx, points, scale, offset),
            () => ctx.stroke(),
          )
          this.drawCurrentArrows(ctx, points, scale)
        } else {
          ctx.globalAlpha = layer.id === 'faults' ? 0.7 : 0.62
          ctx.lineWidth = layer.id === 'faults' ? 1 : 1.2
          this.drawWithCopies(
            scale,
            (offset) => this.traceFlat(ctx, points, scale, false, offset),
            () => ctx.stroke(),
          )
        }
      }
      ctx.globalAlpha = 1
      if (isCurrent) this.drawCurrentLabels(ctx, layer, scale, labelBoxes)
    }
  }

  private drawField(ctx: CanvasRenderingContext2D, scale: number): void {
    const layer = this.layers.get('current-field')
    if (!layer?.visible || !layer.fieldFrame) return
    const step = 56
    ctx.lineCap = 'round'
    ctx.lineWidth = 1.4
    ctx.globalAlpha = 0.82
    for (let screenY = 28; screenY < this.height - 20; screenY += step) {
      for (let screenX = 24; screenX < this.width - 20; screenX += step) {
        const lon = normalizeLon(this.view.lon + (screenX - this.width / 2) / scale)
        const lat = this.view.lat - (screenY - this.height / 2) / scale
        if (lat < -85 || lat > 85) continue
        const sample = sampleCurrentField(layer.fieldFrame, lon, lat)
        if (!sample || sample.speed < 0.04) continue
        const length = Math.min(22, 8 + sample.speed * 9)
        const dx = sample.u / sample.speed
        const dy = -sample.v / sample.speed
        const ex = screenX + dx * length
        const ey = screenY + dy * length
        const color = speedColor(sample.speed)
        ctx.strokeStyle = color
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(screenX, screenY)
        ctx.lineTo(ex, ey)
        ctx.stroke()
        const angle = Math.atan2(ey - screenY, ex - screenX)
        ctx.beginPath()
        ctx.moveTo(ex, ey)
        ctx.lineTo(ex - 4 * Math.cos(angle - Math.PI / 6), ey - 4 * Math.sin(angle - Math.PI / 6))
        ctx.lineTo(ex - 4 * Math.cos(angle + Math.PI / 6), ey - 4 * Math.sin(angle + Math.PI / 6))
        ctx.closePath()
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
  }

  private drawKnowledge(ctx: CanvasRenderingContext2D, scale: number): void {
    for (const layer of this.layers.values()) {
      if (layer.kind !== 'knowledge' || !layer.visible || !layer.entries) continue

      for (const entry of layer.entries) {
        const geometry = entry.geometry
        if (!geometry) continue
        ctx.strokeStyle = layer.color
        ctx.fillStyle = layer.color
        ctx.lineWidth = 2
        if (geometry.type === 'Polygon') {
          const rings = geometry.coordinates
          this.drawWithCopies(
            scale,
            (offset) => this.tracePolyline(ctx, rings[0], scale, true, offset),
            () => {
              ctx.globalAlpha = 0.14
              ctx.fill()
              ctx.globalAlpha = 1
              ctx.stroke()
            },
          )
          for (let i = 1; i < rings.length; i += 1) {
            this.drawWithCopies(
              scale,
              (offset) => this.tracePolyline(ctx, rings[i], scale, true, offset),
              () => ctx.stroke(),
            )
          }
        } else if (geometry.type === 'MultiPolygon') {
          for (const polygon of geometry.coordinates) {
            this.drawWithCopies(
              scale,
              (offset) => this.tracePolyline(ctx, polygon[0], scale, true, offset),
              () => {
                ctx.globalAlpha = 0.14
                ctx.fill()
                ctx.globalAlpha = 1
                ctx.stroke()
              },
            )
            for (let i = 1; i < polygon.length; i += 1) {
              this.drawWithCopies(
                scale,
                (offset) => this.tracePolyline(ctx, polygon[i], scale, true, offset),
                () => ctx.stroke(),
              )
            }
          }
        }
      }

      for (const entry of layer.entries) {
        const geometry = entry.geometry
        if (!geometry) continue
        ctx.strokeStyle = layer.color
        ctx.lineWidth = 2
        if (geometry.type === 'LineString') {
          this.drawWithCopies(
            scale,
            (offset) => this.tracePolyline(ctx, geometry.coordinates, scale, false, offset),
            () => ctx.stroke(),
          )
        } else if (geometry.type === 'MultiLineString') {
          geometry.coordinates.forEach((line) => {
            this.drawWithCopies(
              scale,
              (offset) => this.tracePolyline(ctx, line, scale, false, offset),
              () => ctx.stroke(),
            )
          })
        }
      }

      for (const entry of layer.entries) {
        if (!entry.location) continue
        const point = this.projectLocal(entry.location)
        if (!point.visible) continue
        const small = layer.id === 'knowledge.构造板块' && entry.categoryPath[1] === '小板块'
        ctx.fillStyle = small ? '#7fd6c1' : layer.color
        ctx.globalAlpha = 0.18
        ctx.beginPath()
        ctx.arc(point.x, point.y, small ? 7 : 9, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
        ctx.beginPath()
        ctx.arc(point.x, point.y, small ? 3 : 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  private drawShade(ctx: CanvasRenderingContext2D, scale: number): void {
    if (!this.sun) return
    if (this.shadeDirty) this.updateShade()
    const worldWidth = 360 * scale
    const worldHeight = 180 * scale
    const left = this.width / 2 + normalizeLon(-180 - this.view.lon) * scale
    const top = this.height / 2 - (90 - this.view.lat) * scale
    for (const offset of [-worldWidth, 0, worldWidth]) {
      ctx.drawImage(this.shadeCanvas, left + offset, top, worldWidth, worldHeight)
    }
  }

  private updateShade(): void {
    const sun = this.sun
    if (!sun) return
    const width = this.shadeCanvas.width
    const height = this.shadeCanvas.height
    const image = this.shadeContext.createImageData(width, height)
    const data = image.data
    const sunLat = sun.lat * DEG
    const sunLon = sun.lon
    for (let y = 0; y < height; y += 1) {
      const lat = (90 - ((y + 0.5) / height) * 180) * DEG
      const cosLat = Math.cos(lat)
      const sinLat = Math.sin(lat)
      for (let x = 0; x < width; x += 1) {
        const lon = -180 + ((x + 0.5) / width) * 360
        const delta = (lon - sunLon) * DEG
        const ndl =
          cosLat * Math.cos(delta) * Math.cos(sunLat) + sinLat * Math.sin(sunLat)
        const day = smoothstep(-0.18, 0.18, ndl)
        const alpha = (1 - day) * 0.7
        const index = (y * width + x) * 4
        data[index] = 2
        data[index + 1] = 8
        data[index + 2] = 16
        data[index + 3] = Math.round(alpha * 255)
      }
    }
    this.shadeContext.putImageData(image, 0, 0)
    this.shadeDirty = false
  }

  private drawSun(ctx: CanvasRenderingContext2D): void {
    if (!this.sun) return
    const point = this.projectLocal(this.sun)
    if (!point.visible) return
    const gradient = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, 18)
    gradient.addColorStop(0, 'rgba(255, 244, 180, 0.95)')
    gradient.addColorStop(0.35, 'rgba(255, 217, 106, 0.5)')
    gradient.addColorStop(1, 'rgba(255, 200, 70, 0)')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(point.x, point.y, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffd96a'
    ctx.beginPath()
    ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }

  private drawSelection(ctx: CanvasRenderingContext2D): void {
    if (!this.selection) return
    const point = this.projectLocal(this.selection)
    if (!point.visible) return
    ctx.strokeStyle = '#ffc96b'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(point.x, point.y, 8, 0, Math.PI * 2)
    ctx.stroke()
  }

  /* ---------------------------------------------------------------- */
  /* Input                                                            */
  /* ---------------------------------------------------------------- */

  private pickAt(
    clientX: number,
    clientY: number,
  ): { lonLat: LonLat; feature?: MapFeature } | null {
    const lonLat = this.pick(clientX, clientY)
    if (!lonLat) return null
    const feature = this.findFeature(lonLat, clientX, clientY)
    return { lonLat: feature?.lonLat ?? lonLat, feature }
  }

  private findFeature(
    point: LonLat,
    clientX: number,
    clientY: number,
  ): MapFeature | undefined {
    const scale = this.scale()
    const rect = this.canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const layers = [...this.layers.values()].filter(
      (layer) => layer.kind === 'knowledge' && layer.visible && layer.entries,
    )

    for (const layer of layers) {
      for (const entry of layer.entries ?? []) {
        if (!entry.location) continue
        const projected = this.projectLocal(entry.location)
        if (!projected.visible) continue
        if (Math.hypot(projected.x - x, projected.y - y) <= 12) {
          return featureForEntry(entry)
        }
      }
    }

    for (const layer of layers) {
      for (const entry of layer.entries ?? []) {
        const geometry = entry.geometry
        if (!geometry) continue
        if (geometry.type === 'Polygon') {
          if (insideRing(point.lon, point.lat, geometry.coordinates[0])) {
            return featureForEntry(entry)
          }
        } else if (geometry.type === 'MultiPolygon') {
          if (
            geometry.coordinates.some((polygon) =>
              insideRing(point.lon, point.lat, polygon[0]),
            )
          ) {
            return featureForEntry(entry)
          }
        } else if (geometry.type === 'LineString') {
          if (this.nearLine(geometry.coordinates, x, y)) return featureForEntry(entry)
        } else if (geometry.type === 'MultiLineString') {
          if (geometry.coordinates.some((line) => this.nearLine(line, x, y))) {
            return featureForEntry(entry)
          }
        }
      }
    }

    for (const layer of this.layers.values()) {
      if (layer.kind !== 'events' || !layer.visible || !layer.events || !layer.eventFeature) continue
      for (let index = 0; index < layer.events.length; index += 1) {
        const projected = this.projectLocal(layer.events[index])
        if (!projected.visible) continue
        const radius = layer.eventRadius?.(index) ?? 3
        if (Math.hypot(projected.x - x, projected.y - y) <= Math.max(6, radius + 2)) {
          return layer.eventFeature(index)
        }
      }
    }

    for (const layer of this.layers.values()) {
      if ((layer.kind !== 'lines' && layer.kind !== 'currents') || !layer.visible || !layer.lineData) continue
      for (const line of layer.lineData) {
        const points = line.points
        let previousLon = points[0]
        let unwrapped = previousLon
        let previousX = 0
        let previousY = 0
        for (let i = 0; i < points.length; i += 2) {
          const lon = points[i]
          const lat = points[i + 1]
          if (i > 0) {
            let delta = lon - previousLon
            if (delta > 180) delta -= 360
            else if (delta < -180) delta += 360
            unwrapped += delta
          }
          const px = this.width / 2 + (unwrapped - this.view.lon) * scale
          const py = this.height / 2 - (lat - this.view.lat) * scale
          if (i > 0) {
            const worldWidth = 360 * scale
            for (const offset of [-worldWidth, 0, worldWidth]) {
              if (segmentDistance(x, y, previousX + offset, previousY, px + offset, py) <= 6) {
                return line.feature
              }
            }
          }
          previousLon = lon
          previousX = px
          previousY = py
        }
      }
    }

    const currentFieldLayer = this.layers.get('current-field')
    if (currentFieldLayer?.visible && currentFieldLayer.fieldFrame) {
      const sample = sampleCurrentField(currentFieldLayer.fieldFrame, point.lon, point.lat)
      if (sample && sample.speed >= 0.02) {
        return currentFieldFeature(currentFieldLayer.fieldFrame, point.lon, point.lat, sample)
      }
    }

    const boundaryLayer = this.layers.get('plate-boundaries')
    if (boundaryLayer?.visible) {
      const boundary = this.findBoundaryAt(x, y)
      if (boundary) return boundary
    }

    const plateLayer = this.layers.get('knowledge.构造板块')
    if (plateLayer?.visible) {
      const plate = plateAt(point)
      if (plate) return featureForEntry(plate.entry)
    }
    return undefined
  }

  private findBoundaryAt(x: number, y: number): ReturnType<typeof boundaryFeature> | null {
    const scale = this.scale()
    const worldWidth = 360 * scale
    const offsets = [-worldWidth, 0, worldWidth]
    for (let index = 0; index < boundaryFile.segments.length; index += 1) {
      const segment = boundaryFile.segments[index]
      const points = segment.points
      let previousLon = points[0]
      let unwrapped = previousLon
      let previousX = 0
      let previousY = 0
      for (let i = 0; i < points.length; i += 2) {
        const lon = points[i]
        const lat = points[i + 1]
        if (i > 0) {
          let delta = lon - previousLon
          if (delta > 180) delta -= 360
          else if (delta < -180) delta += 360
          unwrapped += delta
        }
        const px = this.width / 2 + (unwrapped - this.view.lon) * scale
        const py = this.height / 2 - (lat - this.view.lat) * scale
        if (i > 0) {
          for (const offset of offsets) {
            if (segmentDistance(x, y, previousX + offset, previousY, px + offset, py) <= 6) {
              return boundaryFeature(segment, index)
            }
          }
        }
        previousLon = lon
        previousX = px
        previousY = py
      }
    }
    return null
  }

  private nearLine(points: Position[], x: number, y: number): boolean {
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = this.projectLocal({ lon: points[i][0], lat: points[i][1] })
      const b = this.projectLocal({ lon: points[i + 1][0], lat: points[i + 1][1] })
      if (segmentDistance(x, y, a.x, a.y, b.x, b.y) <= 7) return true
    }
    return false
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    this.canvas.setPointerCapture?.(event.pointerId)
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      this.pinch = {
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        zoom: this.view.zoom,
      }
      this.drag.active = false
      return
    }
    if (this.pointers.size === 1) {
      this.drag = {
        active: true,
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        pointerId: event.pointerId,
      }
    }
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const tracked = this.pointers.get(event.pointerId)
    if (tracked) {
      tracked.x = event.clientX
      tracked.y = event.clientY
    }

    if (this.pointers.size === 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()]
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
      this.view.zoom = Math.max(
        1,
        Math.min(8, this.pinch.zoom * (this.pinch.distance / distance)),
      )
      this.scheduleDraw()
      return
    }

    if (this.pointers.size === 1 && this.drag.active) {
      const dx = event.clientX - this.drag.lastX
      const dy = event.clientY - this.drag.lastY
      if (
        Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY) > 4
      ) {
        this.drag.moved = true
      }
      const scale = this.scale()
      this.view.lon = normalizeLon(this.view.lon - dx / scale)
      this.view.lat = clampLat(this.view.lat + dy / scale)
      this.drag.lastX = event.clientX
      this.drag.lastY = event.clientY
      this.scheduleDraw()
      return
    }

    const point = this.pick(event.clientX, event.clientY)
    this.events.emit('hover', { point })
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinch = null
    if (!this.drag.active || this.drag.pointerId !== event.pointerId) return
    const clicked = !this.drag.moved
    this.drag.active = false
    if (!clicked) return
    const hit = this.pickAt(event.clientX, event.clientY)
    const sample: PointerSample = {
      x: event.clientX,
      y: event.clientY,
      lonLat: hit?.lonLat ?? null,
      feature: hit?.feature,
    }
    this.activeTool?.onPointerUp?.(sample, this.host)
  }

  private readonly onPointerLeave = (): void => {
    this.events.emit('hover', { point: null })
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    const before = this.pick(event.clientX, event.clientY)
    this.zoom(Math.exp(event.deltaY * 0.0012))
    if (before) {
      const after = this.pick(event.clientX, event.clientY)
      if (after) {
        this.view.lon = normalizeLon(this.view.lon + (before.lon - after.lon))
        this.view.lat = clampLat(this.view.lat + (before.lat - after.lat))
        this.scheduleDraw()
      }
    }
  }

  private readonly onDoubleClick = (): void => {
    this.zoom(0.7)
  }
}
