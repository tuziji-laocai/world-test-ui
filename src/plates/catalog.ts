import majorJson from '../../data/knowledge/plates.json'
import smallJson from '../../data/knowledge/plates-small.json'
import metaJson from '../../data/plate-meta.json'
import { platePolygons, type PlatePolygon } from './data'
import type { KnowledgeEntry } from '../knowledge/types'
import { normalizeLon, type LonLat } from '../core/geo'
import { contentFor, type PlateContent } from './content'

interface PlateMeta {
  code: string
  major: boolean
  type: string
  areaKm2: number
  neighbors: string[]
  euler: { lat: number; lon: number; rateDegPerMa: number } | null
}

interface PlateMetaFile {
  kind: string
  version: number
  plates: Record<string, PlateMeta>
}

export interface PlateInfo {
  id: string
  name: string
  entry: KnowledgeEntry
  polygon: PlatePolygon
  meta: PlateMeta
  bbox: { minLon: number; maxLon: number; minLat: number; maxLat: number }
  content: PlateContent | undefined
}

const entries = [
  ...(majorJson as { entries: KnowledgeEntry[] }).entries,
  ...(smallJson as { entries: KnowledgeEntry[] }).entries,
]
const meta = (metaJson as unknown as PlateMetaFile).plates

function bboxOf(polygon: PlatePolygon): PlateInfo['bbox'] {
  const scale = platePolygons.scale
  let minLon = 180
  let maxLon = -180
  let minLat = 90
  let maxLat = -90
  for (const ring of polygon.rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const lon = ring[i] * scale
      const lat = ring[i + 1] * scale
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
  }
  return { minLon, maxLon, minLat, maxLat }
}

export const plateCatalog: PlateInfo[] = entries
  .map((entry) => {
    const polygon = platePolygons.plates[entry.id]
    const plateMeta = meta[entry.id]
    if (!polygon || !plateMeta) return null
    return {
      id: entry.id,
      name: entry.name,
      entry,
      polygon,
      meta: plateMeta,
      bbox: bboxOf(polygon),
      content: contentFor(entry.id),
    }
  })
  .filter((item): item is PlateInfo => Boolean(item))
  .sort((a, b) => {
    if (a.meta.major !== b.meta.major) return a.meta.major ? -1 : 1
    return a.name.localeCompare(b.name, 'zh-Hans-CN')
  })

export const plateById = new Map(plateCatalog.map((info) => [info.id, info]))

export const plateIdByCode = new Map<string, string>()
for (const info of plateCatalog) {
  for (const code of info.meta.code.split('/')) {
    plateIdByCode.set(code, info.id)
  }
  if (info.id === 'indo-australian-plate') {
    plateIdByCode.set('IN', info.id)
    plateIdByCode.set('AU', info.id)
  }
}

export function plateIdForCode(code: string): string | null {
  return plateIdByCode.get(code) ?? null
}

export function plateAt(point: LonLat): PlateInfo | null {
  for (const info of plateCatalog) {
    const { minLon, maxLon, minLat, maxLat } = info.bbox
    if (point.lat < minLat || point.lat > maxLat) continue
    // A dateline-spanning bbox can look like the whole world; still safe to test.
    if (minLon <= maxLon && (point.lon < minLon - 1 || point.lon > maxLon + 1)) continue
    for (const ring of info.polygon.rings) {
      if (insideRing(point.lon, point.lat, ring, platePolygons.scale)) return info
    }
  }
  return null
}

function insideRing(lon: number, lat: number, ring: number[], scale: number): boolean {
  let inside = false
  const n = ring.length / 2
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const xi = ring[i * 2] * scale
    const yi = ring[i * 2 + 1] * scale
    const xj = ring[j * 2] * scale
    const yj = ring[j * 2 + 1] * scale
    if (yi > lat !== yj > lat) {
      const x = ((xj - xi) * (lat - yi)) / (yj - yi) + xi
      if (normalizeLon(lon) < x) inside = !inside
    }
  }
  return inside
}

export function formatArea(areaKm2: number): string {
  if (areaKm2 >= 1e8) return `${(areaKm2 / 1e8).toFixed(2)} 亿 km²`
  if (areaKm2 >= 1e4) return `${(areaKm2 / 1e4).toFixed(0)} 万 km²`
  return `${Math.round(areaKm2).toLocaleString('zh-CN')} km²`
}

export function formatEuler(euler: PlateMeta['euler']): string {
  if (!euler) return '—'
  const lat = `${Math.abs(euler.lat).toFixed(1)}°${euler.lat >= 0 ? 'N' : 'S'}`
  const lon = `${Math.abs(euler.lon).toFixed(1)}°${euler.lon >= 0 ? 'E' : 'W'}`
  return `绕 ${lat}, ${lon} · ${euler.rateDegPerMa.toFixed(2)}°/Ma`
}

export function neighborNames(info: PlateInfo): string {
  const names = info.meta.neighbors
    .map((id) => plateById.get(id)?.name)
    .filter((name): name is string => Boolean(name))
  return names.length ? names.join('、') : '—'
}

export function plateNamesAt(point: LonLat): string | null {
  return plateAt(point)?.name ?? null
}
