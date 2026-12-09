import { describe, expect, it } from 'vitest'
import landJson from '../data/land-50m.json'
import { LandIndex, type LandFile } from '../src/core/geo'
import { describePlace } from '../src/core/place'
import { featureForEntry } from '../src/knowledge/feature'
import type { KnowledgeEntry } from '../src/knowledge/types'

const land = new LandIndex(landJson as unknown as LandFile)

describe('shared place and feature detail', () => {
  it('describes land and ocean points', () => {
    expect(describePlace({ lon: 116.4, lat: 39.9 }, land).title).toBe('陆壳')
    expect(describePlace({ lon: 160, lat: 0 }, land).title).toBe('洋壳')
  })

  it('builds a feature card for a point entry', () => {
    const entry: KnowledgeEntry = {
      id: 'himalaya',
      name: '喜马拉雅山脉',
      categoryPath: ['自然地理', '地貌'],
      location: { lon: 86.9, lat: 27.9 },
      summary: '示例',
      source: '示例来源',
    }
    const feature = featureForEntry(entry)
    expect(feature.lonLat).toEqual({ lon: 86.9, lat: 27.9 })
    expect(feature.details.title).toBe('喜马拉雅山脉')
    expect(feature.details.rows.map((row) => row.label)).toContain('纬度')
    expect(feature.details.note).toContain('来源')
    expect(feature.details.featureId).toBe('himalaya')
  })

  it('adds a geometry row for line and polygon entries', () => {
    const entry: KnowledgeEntry = {
      id: 'sahara',
      name: '撒哈拉沙漠',
      categoryPath: ['自然地理', '地貌'],
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 0],
          ],
        ],
      },
      summary: '示例',
      source: '示例来源',
    }
    expect(featureForEntry(entry).details.rows.some((row) => row.label === '几何')).toBe(true)
  })
})
