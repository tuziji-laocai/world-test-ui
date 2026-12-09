import { describe, expect, it } from 'vitest'
import platesJson from '../data/knowledge/plates.json'
import { validateKnowledgeDataset, type KnowledgeDataset } from '../src/knowledge/types'

const dataset = platesJson as KnowledgeDataset

describe('tectonic plate knowledge pack', () => {
  it('validates the shipped plate entries', () => {
    expect(validateKnowledgeDataset(dataset)).toEqual([])
    expect(dataset.entries).toHaveLength(10)
    expect(dataset.entries.every((entry) => entry.categoryPath[0] === '构造板块')).toBe(true)
    expect(dataset.entries.every((entry) => Boolean(entry.location))).toBe(true)
  })
})
