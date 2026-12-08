import { describe, expect, it } from 'vitest'
import landJson from '../data/land-110m.json'
import { LandIndex, type LandFile } from '../src/core/geo'

const land = landJson as unknown as LandFile
const index = new LandIndex(land)

describe('land data', () => {
  it('declares provenance and a usable scale', () => {
    expect(land.kind).toBe('terrashell-land')
    expect(land.source).toContain('Natural Earth')
    expect(land.scale).toBeGreaterThan(0)
    expect(land.rings.length).toBeGreaterThan(100)
  })

  it('keeps every ring closed enough for ray casting', () => {
    for (const ring of land.rings) {
      expect(ring.length % 2).toBe(0)
      expect(ring.length).toBeGreaterThanOrEqual(6)
      for (let i = 0; i < ring.length; i += 2) {
        expect(ring[i] * land.scale).toBeGreaterThanOrEqual(-180)
        expect(ring[i] * land.scale).toBeLessThanOrEqual(180)
        expect(ring[i + 1] * land.scale).toBeGreaterThanOrEqual(-90)
        expect(ring[i + 1] * land.scale).toBeLessThanOrEqual(90)
      }
    }
  })

  it('classifies representative places', () => {
    expect(index.isLand(116.4, 39.9)).toBe(true) // Beijing
    expect(index.isLand(139.7, 35.7)).toBe(true) // Tokyo
    expect(index.isLand(10, 25)).toBe(true) // Sahara
    expect(index.isLand(160, 0)).toBe(false) // central Pacific
    expect(index.isLand(-40, 30)).toBe(false) // mid Atlantic
    expect(index.isLand(0, 0)).toBe(false) // Gulf of Guinea
  })
})
