import { describe, expect, it } from 'vitest'
import metaJson from '../data/plate-meta.json'

interface PlateMetaFile {
  kind: string
  version: number
  source: string
  license: string
  plates: Record<
    string,
    {
      code: string
      major: boolean
      type: string
      areaKm2: number
      neighbors: string[]
      euler: { lat: number; lon: number; rateDegPerMa: number } | null
    }
  >
}

const data = metaJson as unknown as PlateMetaFile

describe('plate metadata', () => {
  it('covers all 51 plates', () => {
    expect(Object.keys(data.plates)).toHaveLength(51)
    expect(Object.values(data.plates).filter((plate) => plate.major)).toHaveLength(10)
  })

  it('has area, neighbours and motion for major plates', () => {
    const pacific = data.plates['pacific-plate']
    expect(pacific.areaKm2).toBeGreaterThan(100_000_000)
    expect(pacific.neighbors.length).toBeGreaterThan(3)
    expect(data.plates['african-plate'].euler?.rateDegPerMa).toBeGreaterThan(0)
    expect(data.plates['caribbean-plate'].type).toBe('微板块')
  })
})
