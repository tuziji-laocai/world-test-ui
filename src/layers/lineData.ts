import * as THREE from 'three'
import { lonLatToVec3 } from '../core/geo'
import type { LayerInstance, LayerPlugin, MapFeature } from '../core/types'

export interface FaultLine {
  name: string
  slip: string
  dip: number | null
  rake: number | null
  rate: string
  catalog: string
  lengthKm: number
  points: number[]
}

export interface AgeLine {
  age: number
  name: string
  points: number[]
}

export const FAULT_COUNT = 4677
export const AGE_COUNT = 1316

export async function loadFaultLines(): Promise<FaultLine[]> {
  const mod = await import('../../data/faults.json')
  return (mod.default as unknown as { faults: FaultLine[] }).faults
}

export async function loadAgeLines(): Promise<AgeLine[]> {
  const mod = await import('../../data/seafloor-age.json')
  return (mod.default as unknown as { lines: AgeLine[] }).lines
}

export function faultColor(slip: string): string {
  if (/Subduction|Reverse|Thrust/i.test(slip)) return '#ff6b5c'
  if (/Normal|Spreading/i.test(slip)) return '#ffd166'
  if (/Dextral|Sinistral|Transform/i.test(slip)) return '#6fb8ff'
  return '#9fb8cf'
}

export function faultFeature(line: FaultLine, index: number): MapFeature {
  return {
    id: `fault-${index}`,
    lonLat: { lon: line.points[0], lat: line.points[1] },
    details: {
      title: line.name,
      kind: 'knowledge',
      rows: [
        { label: '类型', value: line.slip || '—' },
        { label: '长度', value: `${line.lengthKm.toLocaleString('zh-CN')} km` },
        { label: '倾角', value: line.dip === null ? '—' : `${line.dip.toFixed(0)}°` },
        { label: '滑动速率', value: line.rate || '—' },
        { label: '目录', value: line.catalog || '—' },
      ],
      note: '来源：GEM Global Active Faults（harmonized），CC BY-SA 4.0',
    },
  }
}

export function ageColor(age: number): string {
  if (age < 10) return '#ff5c5c'
  if (age < 33) return '#ff9a5c'
  if (age < 66) return '#ffd166'
  if (age < 100) return '#9fe08f'
  if (age < 150) return '#6fb8ff'
  return '#b79bff'
}

export function ageFeature(line: AgeLine, index: number): MapFeature {
  return {
    id: `age-${index}`,
    lonLat: { lon: line.points[0], lat: line.points[1] },
    details: {
      title: `洋壳年龄 · ${line.age.toFixed(1)} Ma`,
      kind: 'knowledge',
      rows: [
        { label: '年龄', value: `${line.age.toFixed(1)} Ma` },
        { label: '等时线', value: line.name || '—' },
      ],
      note: '来源：EarthByte present-day seafloor age isochrons（Seton et al., 2020），CC BY 4.0',
    },
  }
}

interface LineDatum {
  points: number[]
  color: string
  feature: MapFeature
}

interface LineLayerOptions {
  id: string
  title: string
  group: string
  source: string
  license: string
  updated: string
  color: string
  count: number
  load: () => Promise<LineDatum[]>
  opacity?: number
}

export function createLineLayer(options: LineLayerOptions): LayerPlugin {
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
      let object: THREE.LineSegments | null = null
      let geometry: THREE.BufferGeometry | null = null
      let material: THREE.LineBasicMaterial | null = null
      let instance: LayerInstance

      const load = async (): Promise<void> => {
        if (loaded) return
        if (loading) return loading
        loading = (async () => {
          const lines = await options.load()
          const positions: number[] = []
          const colors: number[] = []
          const featureBySegment: MapFeature[] = []
          const color = new THREE.Color()
          for (const line of lines) {
            color.set(line.color)
            const points = line.points
            for (let i = 2; i < points.length; i += 2) {
              if (Math.abs(points[i] - points[i - 2]) > 180) continue
              const a = lonLatToVec3({ lon: points[i - 2], lat: points[i - 1] }, 1.008)
              const b = lonLatToVec3({ lon: points[i], lat: points[i + 1] }, 1.008)
              positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
              colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
              featureBySegment.push(line.feature)
            }
          }
          geometry = new THREE.BufferGeometry()
          geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
          geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
          material = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: options.opacity ?? 0.72,
            depthWrite: false,
          })
          object = new THREE.LineSegments(geometry, material)
          object.renderOrder = 6
          object.userData.featureBySegment = featureBySegment
          group.add(object)
          instance.pickables = [object]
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
          if (object) group.remove(object)
          geometry?.dispose()
          material?.dispose()
        },
      }
      return instance
    },
  }
}

export function createFaultLayer(): LayerPlugin {
  return createLineLayer({
    id: 'faults',
    title: '活动断层（主要）',
    group: '构造',
    source: 'GEM Global Active Faults (harmonized), >=50 km, 2026 snapshot',
    license: 'CC BY-SA 4.0',
    updated: '2026-12',
    color: '#ff6b5c',
    count: FAULT_COUNT,
    opacity: 0.72,
    load: async () => {
      const lines = await loadFaultLines()
      return lines.map((line, index) => ({
        points: line.points,
        color: faultColor(line.slip),
        feature: faultFeature(line, index),
      }))
    },
  })
}

export function createSeafloorAgeLayer(): LayerPlugin {
  return createLineLayer({
    id: 'seafloor-age',
    title: '洋壳年龄（等时线）',
    group: '海洋',
    source: 'EarthByte present-day seafloor age isochrons (Seton et al., 2020; Zenodo 6782543)',
    license: 'CC BY 4.0',
    updated: '2026-12',
    color: '#ff9a5c',
    count: AGE_COUNT,
    opacity: 0.62,
    load: async () => {
      const lines = await loadAgeLines()
      return lines.map((line, index) => ({
        points: line.points,
        color: ageColor(line.age),
        feature: ageFeature(line, index),
      }))
    },
  })
}
