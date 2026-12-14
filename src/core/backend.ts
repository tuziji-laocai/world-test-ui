import type { Emitter } from './events'
import type { LandIndex, LonLat } from './geo'
import type { DetailsModel, ToolPlugin } from './types'
import type { ViewpointPack } from './viewpoint'

export interface LayerSummary {
  id: string
  title: string
  visible: boolean
  color?: string
  count?: number
  group?: string
  source?: string
  license?: string
  updated?: string
  loading?: boolean
  times?: string[]
  time?: string
}

/**
 * The subset of the globe the UI and plugins rely on, so the same shell can
 * fall back to the 2D canvas renderer without WebGL.
 */
export interface MapBackend {
  readonly events: Emitter
  readonly land: LandIndex
  listTools(): ToolPlugin[]
  getActiveToolId(): string | null
  setTool(id: string): void
  listLayers(): LayerSummary[]
  setLayerVisible(id: string, visible: boolean): void
  setLayerTime?(id: string, time: string): void
  setSelection(point: LonLat | null): void
  highlightPlate(id: string | null): void
  showDetails(details: DetailsModel): void
  clearDetails(): void
  pick(clientX: number, clientY: number): LonLat | null
  describePlace(point: LonLat): DetailsModel
  orbit(dx: number, dy: number): void
  zoom(factor: number): void
  setInitialView(lon: number, tiltDeg?: number): void
  setSunAt(point: LonLat): void
  project(point: LonLat): { x: number; y: number; visible: boolean }
  getViewpoint(): ViewpointPack | null
  dispose(): void
}
