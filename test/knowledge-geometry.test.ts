import { describe, expect, it } from 'vitest'
import {
  validateGeometry,
  validateKnowledgeDataset,
  type KnowledgeDataset,
} from '../src/knowledge/types'

function dataset(entries: KnowledgeDataset['entries']): KnowledgeDataset {
  return { version: 1, entries }
}

describe('knowledge geometry validation', () => {
  it('accepts a line and a polygon with holes', () => {
    const result = validateKnowledgeDataset(
      dataset([
        {
          id: 'ridge',
          name: '山脊',
          categoryPath: ['自然地理', '地貌'],
          geometry: {
            type: 'LineString',
            coordinates: [
              [80, 30],
              [86, 28],
            ],
          },
          summary: '示例',
          source: '示例',
        },
        {
          id: 'basin',
          name: '盆地',
          categoryPath: ['自然地理', '地貌'],
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [100, 20],
                [110, 20],
                [110, 30],
                [100, 30],
                [100, 20],
              ],
              [
                [103, 23],
                [107, 23],
                [107, 27],
                [103, 27],
                [103, 23],
              ],
            ],
          },
          summary: '示例',
          source: '示例',
        },
      ]),
    )
    expect(result).toEqual([])
  })

  it('rejects short lines, short rings and out-of-range positions', () => {
    const errors = validateKnowledgeDataset(
      dataset([
        {
          id: 'short-line',
          name: '短线',
          categoryPath: ['自然地理'],
          geometry: { type: 'LineString', coordinates: [[0, 0]] },
          summary: '示例',
          source: '示例',
        },
        {
          id: 'short-ring',
          name: '短面',
          categoryPath: ['自然地理'],
          geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0]]] },
          summary: '示例',
          source: '示例',
        },
        {
          id: 'bad-position',
          name: '越界',
          categoryPath: ['自然地理'],
          geometry: { type: 'LineString', coordinates: [[200, 0], [0, 95]] },
          summary: '示例',
          source: '示例',
        },
      ]),
    )
    expect(errors.some((error) => error.includes('needs at least 2 positions'))).toBe(true)
    expect(errors.some((error) => error.includes('needs at least 3 positions'))).toBe(true)
    expect(errors.some((error) => error.includes('lon out of range'))).toBe(true)
    expect(errors.some((error) => error.includes('lat out of range'))).toBe(true)
  })

  it('requires a geometry or a point', () => {
    const errors = validateKnowledgeDataset(
      dataset([
        {
          id: 'empty',
          name: '空条目',
          categoryPath: ['自然地理'],
          summary: '示例',
          source: '示例',
        },
      ]),
    )
    expect(errors).toContain('entry needs location or geometry: empty')
  })

  it('validates each geometry type directly', () => {
    expect(
      validateGeometry(
        { type: 'MultiLineString', coordinates: [[[0, 0], [1, 1]]] },
        'multi-line',
      ),
    ).toEqual([])
    expect(
      validateGeometry(
        {
          type: 'MultiPolygon',
          coordinates: [
            [
              [
                [0, 0],
                [2, 0],
                [2, 2],
                [0, 0],
              ],
            ],
          ],
        },
        'multi-polygon',
      ),
    ).toEqual([])
  })
})
