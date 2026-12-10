import { describe, expect, it } from 'vitest'
import currentJson from '../data/currents.json'
import sampleJson from '../data/knowledge/sample.json'

interface CurrentFile {
  currents: Array<{ name: string; kind: string; ocean: string; points: number[] }>
}
interface KnowledgeFile {
  entries: Array<{ categoryPath: string[] }>
}

const currents = (currentJson as unknown as CurrentFile).currents
const entries = (sampleJson as unknown as KnowledgeFile).entries

describe('ocean currents and ocean knowledge', () => {
  it('ships 20 simplified major surface currents', () => {
    expect(currents).toHaveLength(20)
    for (const current of currents) {
      expect(['warm', 'cold']).toContain(current.kind)
      expect(current.points.length).toBeGreaterThanOrEqual(4)
      for (let i = 0; i < current.points.length; i += 2) {
        expect(current.points[i]).toBeGreaterThanOrEqual(-180)
        expect(current.points[i]).toBeLessThanOrEqual(180)
        expect(current.points[i + 1]).toBeGreaterThanOrEqual(-90)
        expect(current.points[i + 1]).toBeLessThanOrEqual(90)
      }
    }
  })

  it('groups ocean knowledge entries', () => {
    const ocean = entries.filter((entry) => entry.categoryPath[0] === '海洋地理')
    expect(ocean.length).toBeGreaterThanOrEqual(7)
  })
})
