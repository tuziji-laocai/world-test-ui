import { describe, expect, it } from 'vitest'
import polygonsJson from '../data/plate-polygons.json'

interface PlatePolygonFile {
  kind: string
  version: number
  scale: number
  license: string
  plates: Record<string, { rings: number[][]; centerLon: number }>
}

const data = polygonsJson as unknown as PlatePolygonFile

describe('plate polygon data', () => {
  it('declares provenance and contains major and small plates', () => {
    expect(data.kind).toBe('terrashell-plate-polygons')
    expect(data.license).toBe('ODC-BY-1.0')
    expect(data.plates).toHaveProperty('pacific-plate')
    expect(data.plates).toHaveProperty('caribbean-plate')
    expect(Object.keys(data.plates)).toHaveLength(51)
  })

  it('keeps quantised rings in range', () => {
    for (const plate of Object.values(data.plates)) {
      expect(plate.centerLon).toBeGreaterThanOrEqual(-180)
      expect(plate.centerLon).toBeLessThanOrEqual(180)
      expect(plate.rings.length).toBeGreaterThan(0)
      for (const ring of plate.rings) {
        expect(ring.length % 2).toBe(0)
        expect(ring.length).toBeGreaterThanOrEqual(6)
        for (let i = 0; i < ring.length; i += 2) {
          expect(ring[i] * data.scale).toBeGreaterThanOrEqual(-180)
          expect(ring[i] * data.scale).toBeLessThanOrEqual(180)
          expect(ring[i + 1] * data.scale).toBeGreaterThanOrEqual(-90)
          expect(ring[i + 1] * data.scale).toBeLessThanOrEqual(90)
        }
      }
    }
  })
})
