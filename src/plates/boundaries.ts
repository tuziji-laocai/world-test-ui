import boundaryJson from '../../data/plate-boundaries.json'
import { plateById, plateIdForCode } from './catalog'
import type { MapFeature } from '../core/types'

export type BoundaryType = 'divergent' | 'convergent' | 'transform' | 'other'

export interface BoundarySegment {
  kind: string
  class: string
  type: BoundaryType
  plateA: string
  plateB: string
  lengthKm: number
  points: number[]
}

export interface BoundaryFile {
  kind: string
  version: number
  source: string
  license: string
  attribution: string
  segments: BoundarySegment[]
}

export const boundaryFile = boundaryJson as unknown as BoundaryFile

export const BOUNDARY_STYLES: Record<
  BoundaryType,
  { label: string; color: string }
> = {
  divergent: { label: '离散边界', color: '#ff9a5c' },
  convergent: { label: '汇聚边界', color: '#6fb8ff' },
  transform: { label: '转换边界', color: '#9fe08f' },
  other: { label: '其他边界', color: '#9fb8cf' },
}

export const CLASS_LABELS: Record<string, string> = {
  OSR: '洋中脊',
  CRB: '陆内裂谷',
  SUB: '俯冲带',
  OCB: '大洋汇聚',
  CCB: '大陆碰撞',
  OTF: '洋底转换断层',
  CTF: '陆内转换断层',
}

export function boundaryFeature(segment: BoundarySegment, index: number): MapFeature {
  const type = BOUNDARY_STYLES[segment.type] ?? BOUNDARY_STYLES.other
  const a = plateById.get(plateIdForCode(segment.plateA) ?? '')
  const b = plateById.get(plateIdForCode(segment.plateB) ?? '')
  const names = [a?.name, b?.name].filter(Boolean).join(' / ') || '板块边界'
  return {
    id: `plate-boundary-${index}`,
    details: {
      title: names,
      kind: 'knowledge',
      rows: [
        { label: '类型', value: type.label },
        { label: '边界级别', value: CLASS_LABELS[segment.class] ?? segment.class },
        { label: '相邻板块', value: names },
        { label: '长度', value: `${Math.round(segment.lengthKm).toLocaleString('zh-CN')} km` },
      ],
      note: `PB2002 板块边界数据\\n来源：${boundaryFile.source}`,
    },
  }
}
