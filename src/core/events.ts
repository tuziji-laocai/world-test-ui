import type { LonLat } from './geo'
import type { DetailsModel, MapFeature } from './types'

export interface GlobeEvents {
  'tool:change': { id: string }
  'viewpoint:change': { id: string }
  'selection:change': { point: LonLat | null }
  'details:change': { details: DetailsModel | null }
  'data:change': { reason: string }
  'layers:change': { id: string; loading: boolean }
  'status': { text: string }
  'hover': { point: LonLat | null; feature?: MapFeature }
}

type AnyHandler = (payload: never) => void

export class Emitter {
  private listeners = new Map<keyof GlobeEvents, Set<AnyHandler>>()

  on<K extends keyof GlobeEvents>(type: K, handler: (payload: GlobeEvents[K]) => void): () => void {
    let set = this.listeners.get(type)
    if (!set) {
      set = new Set()
      this.listeners.set(type, set)
    }
    set.add(handler as unknown as AnyHandler)
    return () => this.off(type, handler)
  }

  off<K extends keyof GlobeEvents>(type: K, handler: (payload: GlobeEvents[K]) => void): void {
    this.listeners.get(type)?.delete(handler as unknown as AnyHandler)
  }

  emit<K extends keyof GlobeEvents>(type: K, payload: GlobeEvents[K]): void {
    const set = this.listeners.get(type)
    if (!set) return
    for (const handler of [...set]) {
      ;(handler as unknown as (value: GlobeEvents[K]) => void)(payload)
    }
  }

  clear(): void {
    this.listeners.clear()
  }
}
