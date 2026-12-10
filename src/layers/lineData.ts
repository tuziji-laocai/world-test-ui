import * as THREE from 'three'
import faultJson from '../../data/faults.json'
import ageJson from '../../data/seafloor-age.json'
import { lonLatToVec3 } from '../core/geo'
import type { LayerPlugin, MapFeature } from '../core/types'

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

export const faultLines = (faultJson as unknown as { faults: FaultLine[] }).faults
export const ageLines = (ageJson as unknown as { lines: AgeLine[] }).lines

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

interface LineLayerOptions {
  id: string
  title: string
  group: string
  source: string
  license: string
  updated: string
  color: string
  lines: Array<{ points: number[]; color: string; feature: MapFeature }>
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
    count: options.lines.length,
    defaultVisible: false,
    create() {
      const positions: number[] = []
      const colors: number[] = []
      const featureBySegment: MapFeature[] = []
      const featureColor = new THREE.Color()
      for (const line of options.lines) {
        featureColor.set(line.color)
        const points = line.points
        for (let i = 2; i < points.length; i += 2) {
          if (Math.abs(points[i] - points[i - 2]) > 180) continue
          const a = lonLatToVec3({ lon: points[i - 2], lat: points[i - 1] }, 1.008)
          const b = lonLatToVec3({ lon: points[i], lat: points[i + 1] }, 1.008)
          positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
          colors.push(
            featureColor.r,
            featureColor.g,
            featureColor.b,
            featureColor.r,
            featureColor.g,
            featureColor.b,
          )
          featureBySegment.push(line.feature)
        }
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      const material = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: options.opacity ?? 0.72,
        depthWrite: false,
      })
      const object = new THREE.LineSegments(geometry, material)
      object.renderOrder = 6
      object.userData.featureBySegment = featureBySegment
      return {
        object,
        pickables: [object],
        dispose() {
          geometry.dispose()
          material.dispose()
        },
      }
    },
  }
}

export const faultLayer = createLineLayer({
  id: 'faults',
  title: '活动断层（主要）',
  group: '构造',
  source: 'GEM Global Active Faults (harmonized), >=50 km, 2026 snapshot',
  license: 'CC BY-SA 4.0',
  updated: '2026-12',
  color: '#ff6b5c',
  lines: faultLines.map((line, index) => ({
    points: line.points,
    color: faultColor(line.slip),
    feature: faultFeature(line, index),
  })),
})

export const seafloorAgeLayer = createLineLayer({
  id: 'seafloor-age',
  title: '洋壳年龄（等时线）',
  group: '海洋',
  source: 'EarthByte present-day seafloor age isochrons (Seton et al., 2020; Zenodo 6782543)',
  license: 'CC BY 4.0',
  updated: '2026-12',
  color: '#ff9a5c',
  lines: ageLines.map((line, index) => ({
    points: line.points,
    color: ageColor(line.age),
    feature: ageFeature(line, index),
  })),
  opacity: 0.62,
})
