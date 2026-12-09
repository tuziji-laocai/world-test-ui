import type { LonLat } from '../core/geo'

export type Position = [number, number]

export interface LineStringGeometry {
  type: 'LineString'
  coordinates: Position[]
}

export interface MultiLineStringGeometry {
  type: 'MultiLineString'
  coordinates: Position[][]
}

export interface PolygonGeometry {
  type: 'Polygon'
  /** First ring is the exterior, the rest are holes. */
  coordinates: Position[][]
}

export interface MultiPolygonGeometry {
  type: 'MultiPolygon'
  coordinates: Position[][][]
}

export type KnowledgeGeometry =
  | LineStringGeometry
  | MultiLineStringGeometry
  | PolygonGeometry
  | MultiPolygonGeometry

export interface KnowledgeEntry {
  id: string
  name: string
  /** e.g. ["自然地理", "地貌"] or ["地勘", "矿产"]. */
  categoryPath: string[]
  /** A point feature; use `geometry` for lines and polygons. */
  location?: LonLat
  /** Optional line/polygon geometry; both location and geometry may coexist. */
  geometry?: KnowledgeGeometry
  summary: string
  source: string
  tags?: string[]
}

export interface KnowledgeDataset {
  version: 1
  entries: KnowledgeEntry[]
}

function validatePosition(position: Position, entryId: string, label: string): string[] {
  const errors: string[] = []
  if (!Array.isArray(position) || position.length < 2) {
    errors.push(`${label} must be [lon, lat]: ${entryId}`)
    return errors
  }
  const [lon, lat] = position
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
    errors.push(`${label}.lon out of range: ${entryId}`)
  }
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    errors.push(`${label}.lat out of range: ${entryId}`)
  }
  return errors
}

function validateLine(coordinates: Position[], entryId: string, label: string): string[] {
  const errors: string[] = []
  if (!Array.isArray(coordinates) || coordinates.length < 2) {
    errors.push(`${label} needs at least 2 positions: ${entryId}`)
    return errors
  }
  coordinates.forEach((position, index) => {
    errors.push(...validatePosition(position, entryId, `${label}[${index}]`))
  })
  return errors
}

function validateRing(ring: Position[], entryId: string, label: string): string[] {
  const errors: string[] = []
  if (!Array.isArray(ring) || ring.length < 3) {
    errors.push(`${label} needs at least 3 positions: ${entryId}`)
    return errors
  }
  ring.forEach((position, index) => {
    errors.push(...validatePosition(position, entryId, `${label}[${index}]`))
  })
  return errors
}

function validatePolygonRings(rings: Position[][], entryId: string, label: string): string[] {
  const errors: string[] = []
  if (!Array.isArray(rings) || rings.length === 0) {
    errors.push(`${label} needs at least one ring: ${entryId}`)
    return errors
  }
  rings.forEach((ring, index) => {
    errors.push(...validateRing(ring, entryId, `${label}[${index}]`))
  })
  return errors
}

export function validateGeometry(geometry: KnowledgeGeometry, entryId: string): string[] {
  switch (geometry.type) {
    case 'LineString':
      return validateLine(geometry.coordinates, entryId, 'geometry.coordinates')
    case 'MultiLineString': {
      if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length === 0) {
        return [`geometry.coordinates needs at least one line: ${entryId}`]
      }
      return geometry.coordinates.flatMap((line, index) =>
        validateLine(line, entryId, `geometry.coordinates[${index}]`),
      )
    }
    case 'Polygon':
      return validatePolygonRings(geometry.coordinates, entryId, 'geometry.coordinates')
    case 'MultiPolygon': {
      if (!Array.isArray(geometry.coordinates) || geometry.coordinates.length === 0) {
        return [`geometry.coordinates needs at least one polygon: ${entryId}`]
      }
      return geometry.coordinates.flatMap((polygon, index) =>
        validatePolygonRings(polygon, entryId, `geometry.coordinates[${index}]`),
      )
    }
    default:
      return [`unsupported geometry type: ${entryId}`]
  }
}

export function validateKnowledgeDataset(dataset: KnowledgeDataset): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  if (dataset.version !== 1) errors.push('dataset.version must be 1')
  if (!Array.isArray(dataset.entries)) errors.push('dataset.entries must be an array')

  for (const entry of dataset.entries ?? []) {
    if (!entry.id.trim()) errors.push('entry.id is required')
    if (seen.has(entry.id)) errors.push(`duplicate entry id: ${entry.id}`)
    seen.add(entry.id)
    if (!entry.name.trim()) errors.push(`entry.name is required: ${entry.id}`)
    if (!entry.summary.trim()) errors.push(`entry.summary is required: ${entry.id}`)
    if (!entry.source.trim()) errors.push(`entry.source is required: ${entry.id}`)
    if (!Array.isArray(entry.categoryPath) || entry.categoryPath.length === 0) {
      errors.push(`entry.categoryPath is required: ${entry.id}`)
    } else if (entry.categoryPath.some((item) => !item.trim())) {
      errors.push(`entry.categoryPath has an empty segment: ${entry.id}`)
    }
    if (!entry.location && !entry.geometry) {
      errors.push(`entry needs location or geometry: ${entry.id}`)
    }
    if (entry.location) {
      const { lon, lat } = entry.location
      if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
        errors.push(`entry.location.lon out of range: ${entry.id}`)
      }
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        errors.push(`entry.location.lat out of range: ${entry.id}`)
      }
    }
    if (entry.geometry) errors.push(...validateGeometry(entry.geometry, entry.id))
  }
  return errors
}
