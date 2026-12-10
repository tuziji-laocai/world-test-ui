import { describe, expect, it } from 'vitest'
import quakeJson from '../data/earthquakes.json'
import volcanoJson from '../data/volcanoes.json'

interface QuakeFile {
  points: Array<{ lon: number; lat: number; mag: number; depth: number; date: string; place: string }>
}
interface VolcanoFile {
  points: Array<{ lon: number; lat: number; name: string; type: string; country: string; summary: string }>
}

const quakes = (quakeJson as unknown as QuakeFile).points
const volcanoes = (volcanoJson as unknown as VolcanoFile).points

describe('earthquake and volcano layers', () => {
  it('ships a compact USGS M6+ snapshot', () => {
    expect(quakes).toHaveLength(7962)
    for (const quake of quakes) {
      expect(quake.lon).toBeGreaterThanOrEqual(-180)
      expect(quake.lon).toBeLessThanOrEqual(180)
      expect(quake.lat).toBeGreaterThanOrEqual(-90)
      expect(quake.lat).toBeLessThanOrEqual(90)
      expect(quake.mag).toBeGreaterThanOrEqual(6)
      expect(quake.depth).toBeGreaterThanOrEqual(0)
      expect(quake.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  it('ships the Smithsonian Holocene volcano list', () => {
    expect(volcanoes).toHaveLength(1209)
    for (const volcano of volcanoes) {
      expect(volcano.lon).toBeGreaterThanOrEqual(-180)
      expect(volcano.lon).toBeLessThanOrEqual(180)
      expect(volcano.lat).toBeGreaterThanOrEqual(-90)
      expect(volcano.lat).toBeLessThanOrEqual(90)
      expect(volcano.name.length).toBeGreaterThan(0)
    }
  })
})
