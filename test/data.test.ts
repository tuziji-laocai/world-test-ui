import { describe, expect, it } from 'vitest'
import datasetJson from '../data/knowledge/sample.json'
import { validateKnowledgeDataset, type KnowledgeDataset } from '../src/knowledge/types'
import { validateViewpoint, type ViewpointPack } from '../src/core/viewpoint'

const dataset = datasetJson as KnowledgeDataset

describe('knowledge dataset', () => {
  it('validates the shipped sample', () => {
    expect(validateKnowledgeDataset(dataset)).toEqual([])
    expect(dataset.entries.length).toBeGreaterThan(0)
    for (const entry of dataset.entries) {
      expect(entry.categoryPath.length).toBeGreaterThan(0)
      expect(entry.source.length).toBeGreaterThan(0)
      expect(Boolean(entry.location || entry.geometry)).toBe(true)
    }
    expect(dataset.entries.some((entry) => entry.geometry?.type === 'Polygon')).toBe(true)
    expect(dataset.entries.some((entry) => entry.geometry?.type === 'MultiLineString')).toBe(true)
  })

  it('reports duplicate ids and bad coordinates', () => {
    const broken: KnowledgeDataset = {
      version: 1,
      entries: [
        {
          id: 'x',
          name: 'X',
          categoryPath: ['自然地理'],
          location: { lon: 200, lat: 0 },
          summary: 's',
          source: 's',
        },
        {
          id: 'x',
          name: 'X2',
          categoryPath: ['自然地理'],
          summary: 's',
          source: 's',
        },
      ],
    }
    const errors = validateKnowledgeDataset(broken)
    expect(errors.some((error) => error.includes('duplicate'))).toBe(true)
    expect(errors.some((error) => error.includes('lon out of range'))).toBe(true)
  })
})

describe('viewpoints', () => {
  it('accepts a clearly marked schematic pack', () => {
    const pack: ViewpointPack = {
      id: 'schematic',
      label: '示意模式',
      scope: 'schematic',
      source: 'demo',
      disclaimer: 'not an official map',
    }
    expect(validateViewpoint(pack)).toEqual([])
  })

  it('rejects an official pack without an approval number', () => {
    const pack: ViewpointPack = {
      id: 'official',
      label: '官方',
      scope: 'official',
      source: 'standard map service',
      disclaimer: 'official boundaries',
    }
    expect(validateViewpoint(pack)).toContain('official viewpoints require approvalNo')
  })
})
