import { describe, expect, it } from 'vitest'
import { categoryColor, loadKnowledgePacks } from '../src/knowledge/loader'
import type { KnowledgeDataset } from '../src/knowledge/types'

function dataset(entries: KnowledgeDataset['entries']): KnowledgeDataset {
  return { version: 1, entries }
}

const nature = {
  id: 'himalaya',
  name: '喜马拉雅山脉',
  categoryPath: ['自然地理', '地貌'],
  location: { lon: 86.9, lat: 27.9 },
  summary: '示例',
  source: '示例来源',
}

const human = {
  id: 'east-asia',
  name: '东亚人口稠密区',
  categoryPath: ['人文地理', '人口'],
  location: { lon: 121.5, lat: 31.2 },
  summary: '示例',
  source: '示例来源',
}

describe('knowledge loader', () => {
  it('groups located entries by the first category segment', () => {
    const result = loadKnowledgePacks([
      { name: 'a.json', dataset: dataset([nature, human]) },
      { name: 'b.json', dataset: dataset([{ ...nature, id: 'himalaya-2' }]) },
    ])
    expect(result.errors).toEqual([])
    expect(result.groups.map((group) => group.category)).toEqual(['自然地理', '人文地理'])
    expect(result.groups[0].entries).toHaveLength(2)
    expect(result.groups[0].color).toBe(categoryColor('自然地理'))
  })

  it('deduplicates ids across packs without dropping the first', () => {
    const result = loadKnowledgePacks([
      { name: 'a.json', dataset: dataset([nature]) },
      { name: 'b.json', dataset: dataset([{ ...nature, id: 'himalaya' }]) },
    ])
    expect(result.groups[0].entries).toHaveLength(1)
    expect(result.errors.some((error) => error.includes('duplicate entry id'))).toBe(true)
  })

  it('skips invalid packs and categories with no located entries', () => {
    const result = loadKnowledgePacks([
      { name: 'broken.json', dataset: { version: 2 as 1, entries: [] } },
      {
        name: 'area-only.json',
        dataset: dataset([
          {
            id: 'area',
            name: '区域条目',
            categoryPath: ['地勘'],
            summary: '只有面，没有点',
            source: '示例',
          },
        ]),
      },
    ])
    expect(result.groups).toEqual([])
    expect(result.errors.some((error) => error.includes('broken.json'))).toBe(true)
  })

  it('maps known categories to colours and falls back otherwise', () => {
    expect(categoryColor('自然地理')).not.toBe(categoryColor('未知分类'))
    expect(categoryColor('地勘')).toBe('#ff8a5c')
  })
})
