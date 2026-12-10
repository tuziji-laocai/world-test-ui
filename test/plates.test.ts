import { describe, expect, it } from 'vitest'
import platesJson from '../data/knowledge/plates.json'
import { validateKnowledgeDataset, type KnowledgeDataset } from '../src/knowledge/types'
import { featureForEntry } from '../src/knowledge/feature'

const dataset = platesJson as KnowledgeDataset

describe('tectonic plate knowledge pack', () => {
  it('validates the shipped plate entries', () => {
    expect(validateKnowledgeDataset(dataset)).toEqual([])
    expect(dataset.entries).toHaveLength(10)
    expect(dataset.entries.every((entry) => entry.categoryPath[0] === '构造板块')).toBe(true)
    expect(dataset.entries.every((entry) => Boolean(entry.location))).toBe(true)
  })

  it('adds structured plate fields to the detail card', () => {
    const entry = dataset.entries.find((item) => item.id === 'african-plate')
    expect(entry).toBeDefined()
    const labels = featureForEntry(entry!).details.rows.map((row) => row.label)
    expect(labels).toEqual(
      expect.arrayContaining(['类型', '面积', '相邻板块', '运动']),
    )
  })
})
