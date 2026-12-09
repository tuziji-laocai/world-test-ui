import { describe, expect, it } from 'vitest'
import smallJson from '../data/knowledge/plates-small.json'
import { validateKnowledgeDataset, type KnowledgeDataset } from '../src/knowledge/types'

const dataset = smallJson as KnowledgeDataset
const ids = new Set(dataset.entries.map((entry) => entry.id))

describe('small tectonic plate knowledge pack', () => {
  it('validates the shipped small plate entries', () => {
    expect(validateKnowledgeDataset(dataset)).toEqual([])
    expect(dataset.entries).toHaveLength(41)
    expect(dataset.entries.every((entry) => entry.categoryPath[0] === '构造板块')).toBe(true)
    expect(dataset.entries.every((entry) => entry.categoryPath[1] === '小板块')).toBe(true)
    expect(ids.size).toBe(41)
    expect(ids.has('caribbean-plate')).toBe(true)
    expect(ids.has('juan-de-fuca-plate')).toBe(true)
  })

  it('places every small plate marker on a representative point', () => {
    for (const entry of dataset.entries) {
      expect(entry.location).toBeDefined()
      expect(entry.location!.lon).toBeGreaterThanOrEqual(-180)
      expect(entry.location!.lon).toBeLessThanOrEqual(180)
      expect(entry.location!.lat).toBeGreaterThanOrEqual(-90)
      expect(entry.location!.lat).toBeLessThanOrEqual(90)
    }
  })
})
