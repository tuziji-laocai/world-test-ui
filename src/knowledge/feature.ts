import { formatLat, formatLon } from '../core/geo'
import type { MapFeature } from '../core/types'
import type { KnowledgeEntry, KnowledgeGeometry } from './types'

export function geometryLabel(geometry: KnowledgeGeometry): string {
  return geometry.type === 'LineString' || geometry.type === 'MultiLineString' ? '线' : '面'
}

export function featureForEntry(entry: KnowledgeEntry): MapFeature {
  const rows = [{ label: '分类', value: entry.categoryPath.join(' / ') }]
  if (entry.location) {
    rows.push({ label: '纬度', value: formatLat(entry.location.lat) })
    rows.push({ label: '经度', value: formatLon(entry.location.lon) })
  }
  if (entry.geometry) rows.push({ label: '几何', value: geometryLabel(entry.geometry) })

  return {
    id: entry.id,
    lonLat: entry.location,
    details: {
      title: entry.name,
      kind: 'knowledge',
      rows,
      note: `${entry.summary}\n来源：${entry.source}`,
      featureId: entry.id,
    },
  }
}
