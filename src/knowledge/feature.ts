import { formatLat, formatLon } from '../core/geo'
import type { MapFeature } from '../core/types'
import type { KnowledgeEntry, KnowledgeGeometry } from './types'
import { formatArea, formatEuler, neighborNames, plateById } from '../plates/catalog'

export function geometryLabel(geometry: KnowledgeGeometry): string {
  return geometry.type === 'LineString' || geometry.type === 'MultiLineString' ? '线' : '面'
}

export function featureForEntry(entry: KnowledgeEntry): MapFeature {
  const rows = [{ label: '分类', value: entry.categoryPath[0] }]
  const plate = plateById.get(entry.id)
  if (!plate) rows[0].value = entry.categoryPath.join(' / ')
  if (plate) {
    rows.push({ label: '类型', value: plate.meta.type })
    rows.push({ label: '面积', value: formatArea(plate.meta.areaKm2) })
    rows.push({ label: '相邻板块', value: neighborNames(plate) })
    rows.push({ label: '运动', value: formatEuler(plate.meta.euler) })
    if (plate.id === 'indo-australian-plate') {
      rows.push({ label: '分组', value: 'PB2002 分列为印度 / 澳大利亚' })
    }
  }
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
      note: `${entry.summary}\n${plate ? '面积：主要板块为常见近似值，小板块为轮廓估算\n' : ''}来源：${entry.source}`,
      featureId: entry.id,
    },
  }
}
