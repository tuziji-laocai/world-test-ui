import type * as THREE from 'three'
import type { LonLat } from './geo'

export interface DetailsRow {
  label: string
  value: string
}

export type DetailsKind = 'place' | 'measure' | 'tool' | 'knowledge'

export interface DetailsModel {
  title: string
  kind: DetailsKind
  rows: DetailsRow[]
  note?: string
  /** Set for knowledge entries; used to open a richer detail view. */
  featureId?: string
}

/** A clickable object on the globe, e.g. a knowledge entry. */
export interface MapFeature {
  id: string
  /** Present for point features; region clicks supply their own hit point. */
  lonLat?: LonLat
  details: DetailsModel
}

export interface PointerSample {
  /** Client coordinates relative to the canvas. */
  x: number
  y: number
  lonLat: LonLat | null
  feature?: MapFeature
}

/** The surface a tool plugin is allowed to touch. */
export interface ToolHost {
  pick(x: number, y: number): LonLat | null
  describePlace(point: LonLat): DetailsModel
  orbit(dx: number, dy: number): void
  zoom(factor: number): void
  setSelection(point: LonLat | null): void
  getSelection(): LonLat | null
  showDetails(details: DetailsModel): void
  clearDetails(): void
  addOverlay(object: THREE.Object3D): void
  removeOverlay(object: THREE.Object3D): void
  setStatus(text: string): void
  requestRender(): void
}

/**
 * A tool is a small state machine over pointer events. The host keeps drag
 * gestures for orbiting, so a tool receives `onPointerUp` only for real clicks.
 */
export interface ToolPlugin {
  id: string
  title: string
  hint: string
  cursor?: string
  /** Mark plugin-provided tools so the UI can label them. */
  plugin?: boolean
  onActivate?(host: ToolHost): void
  onDeactivate?(host: ToolHost): void
  onPointerDown?(sample: PointerSample, host: ToolHost): void
  onPointerUp?(sample: PointerSample, host: ToolHost): void
}

export interface LayerInstance {
  object: THREE.Object3D
  /** Objects the host should raycast for clickable features. */
  pickables?: THREE.Object3D[]
  /** Called when visibility changes; async layers can load data here. */
  setVisible?(visible: boolean): void | Promise<void>
  getTimes?(): string[]
  getTime?(): string
  setTime?(time: string): void | Promise<void>
  dispose?(): void
}

export interface LayerPlugin {
  id: string
  title: string
  defaultVisible?: boolean
  /** Optional swatch colour shown in the layer panel. */
  color?: string
  /** Optional item count shown next to the layer title. */
  count?: number
  /** Layer group shown in the panel, e.g. 底图 / 构造 / 自然. */
  group?: string
  source?: string
  license?: string
  updated?: string
  create(): LayerInstance
}
