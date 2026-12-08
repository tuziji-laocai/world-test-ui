import type { LonLat } from '../core/geo'

export interface KnowledgeEntry {
  id: string
  name: string
  /** e.g. ["自然地理", "地貌"] or ["地勘", "矿产"]. */
  categoryPath: string[]
  location?: LonLat
  summary: string
  source: string
  tags?: string[]
}

export interface KnowledgeDataset {
  version: 1
  entries: KnowledgeEntry[]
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
    if (entry.location) {
      const { lon, lat } = entry.location
      if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
        errors.push(`entry.location.lon out of range: ${entry.id}`)
      }
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
        errors.push(`entry.location.lat out of range: ${entry.id}`)
      }
    }
  }
  return errors
}
