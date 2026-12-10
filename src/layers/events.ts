import * as THREE from 'three'
import { lonLatToVec3 } from '../core/geo'
import type { LayerInstance, LayerPlugin, MapFeature } from '../core/types'

export interface QuakePoint {
  lon: number
  lat: number
  mag: number
  depth: number
  date: string
  place: string
}

export interface VolcanoPoint {
  vn: number
  name: string
  lon: number
  lat: number
  elev: number | null
  type: string
  country: string
  region: string
  last: number | null
  summary: string
}

export const QUAKE_COUNT = 7962
export const VOLCANO_COUNT = 1209

export async function loadQuakePoints(): Promise<QuakePoint[]> {
  const mod = await import('../../data/earthquakes.json')
  return (mod.default as unknown as { points: QuakePoint[] }).points
}

export async function loadVolcanoPoints(): Promise<VolcanoPoint[]> {
  const mod = await import('../../data/volcanoes.json')
  return (mod.default as unknown as { points: VolcanoPoint[] }).points
}

export function quakeColor(depth: number): string {
  if (depth <= 70) return '#ff9a6c'
  if (depth <= 300) return '#ffd166'
  return '#6fb8ff'
}

export function quakeRadius(mag: number): number {
  return Math.max(2, Math.min(5, 1.2 + mag * 0.35))
}

export function earthquakeFeature(point: QuakePoint, index: number): MapFeature {
  return {
    id: `quake-${index}`,
    lonLat: { lon: point.lon, lat: point.lat },
    details: {
      title: `M ${point.mag.toFixed(1)} · ${point.place || '地震'}`,
      kind: 'knowledge',
      rows: [
        { label: '日期', value: point.date },
        { label: '震级', value: `M ${point.mag.toFixed(1)}` },
        { label: '深度', value: `${point.depth} km` },
        { label: '位置', value: point.place || '—' },
      ],
      note: '来源：USGS Earthquake Catalog（1970–2026，M6.0+，静态快照）',
    },
  }
}

function formatLastYear(year: number | null): string {
  if (year === null) return '—'
  if (year < 0) return `公元前 ${Math.abs(year).toLocaleString('zh-CN')} 年`
  return `${year.toLocaleString('zh-CN')} 年`
}

export function volcanoFeature(point: VolcanoPoint, index: number): MapFeature {
  return {
    id: `volcano-${index}`,
    lonLat: { lon: point.lon, lat: point.lat },
    details: {
      title: point.name,
      kind: 'knowledge',
      rows: [
        { label: '国家', value: point.country || '—' },
        { label: '类型', value: point.type || '—' },
        { label: '海拔', value: point.elev === null ? '—' : `${point.elev} m` },
        { label: '最近喷发', value: formatLastYear(point.last) },
      ],
      note: `${point.summary || ''}\n来源：Smithsonian Global Volcanism Program · Volcanoes of the World`,
    },
  }
}

interface EventDatum {
  point: { lon: number; lat: number }
  feature: MapFeature
  color: string
}

interface EventLayerOptions {
  id: string
  title: string
  group: string
  source: string
  license: string
  updated: string
  color: string
  size: number
  count: number
  load: () => Promise<EventDatum[]>
}

export function createEventLayer(options: EventLayerOptions): LayerPlugin {
  return {
    id: options.id,
    title: options.title,
    group: options.group,
    source: options.source,
    license: options.license,
    updated: options.updated,
    color: options.color,
    count: options.count,
    defaultVisible: false,
    create() {
      const group = new THREE.Group()
      let loaded = false
      let loading: Promise<void> | null = null
      let pickable: THREE.Points | null = null
      let geometry: THREE.BufferGeometry | null = null
      let material: THREE.PointsMaterial | null = null
      let instance: LayerInstance

      const load = async (): Promise<void> => {
        if (loaded) return
        if (loading) return loading
        loading = (async () => {
          const data = await options.load()
          const positions = new Float32Array(data.length * 3)
          const colors = new Float32Array(data.length * 3)
          const features: MapFeature[] = []
          const color = new THREE.Color()
          data.forEach((datum, index) => {
            const v = lonLatToVec3(datum.point, 1.01)
            positions[index * 3] = v.x
            positions[index * 3 + 1] = v.y
            positions[index * 3 + 2] = v.z
            color.set(datum.color)
            colors[index * 3] = color.r
            colors[index * 3 + 1] = color.g
            colors[index * 3 + 2] = color.b
            features.push(datum.feature)
          })
          geometry = new THREE.BufferGeometry()
          geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
          geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
          material = new THREE.PointsMaterial({
            size: options.size,
            vertexColors: true,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            sizeAttenuation: true,
          })
          pickable = new THREE.Points(geometry, material)
          pickable.renderOrder = 9
          pickable.userData.features = features
          group.add(pickable)
          instance.pickables = [pickable]
          loaded = true
        })().finally(() => {
          loading = null
        })
        return loading
      }

      instance = {
        object: group,
        pickables: [],
        setVisible(visible) {
          if (visible) return load()
          return undefined
        },
        dispose() {
          if (pickable) group.remove(pickable)
          geometry?.dispose()
          material?.dispose()
        },
      }
      return instance
    },
  }
}

export function createEarthquakeLayer(): LayerPlugin {
  return createEventLayer({
    id: 'earthquakes',
    title: '地震',
    group: '构造',
    source: 'USGS Earthquake Catalog, M6.0+ 1970–2026',
    license: 'USGS public domain',
    updated: '2026-12',
    color: '#ffb06b',
    size: 0.0085,
    count: QUAKE_COUNT,
    load: async () => {
      const points = await loadQuakePoints()
      return points.map((point, index) => ({
        point,
        feature: earthquakeFeature(point, index),
        color: quakeColor(point.depth),
      }))
    },
  })
}

export function createVolcanoLayer(): LayerPlugin {
  return createEventLayer({
    id: 'volcanoes',
    title: '火山',
    group: '构造',
    source: 'Smithsonian Global Volcanism Program, Holocene volcanoes',
    license: 'Smithsonian GVP terms / citation',
    updated: '2026-12',
    color: '#ff4d4d',
    size: 0.012,
    count: VOLCANO_COUNT,
    load: async () => {
      const points = await loadVolcanoPoints()
      return points.map((point, index) => ({
        point,
        feature: volcanoFeature(point, index),
        color: '#ff4d4d',
      }))
    },
  })
}
