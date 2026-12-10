import { describe, expect, it } from 'vitest'
import contentJson from '../data/plate-content.json'

interface ContentFile {
  version: number
  plates: Record<
    string,
    {
      lithosphere: string
      crust: string
      overview: string[]
      features: string[]
      boundaries: string[]
      motion: string
      sources: Array<{ label: string; url: string }>
    }
  >
}

const data = contentJson as unknown as ContentFile

const majors = [
  'pacific-plate',
  'north-american-plate',
  'eurasian-plate',
  'african-plate',
  'antarctic-plate',
  'indo-australian-plate',
  'south-american-plate',
  'nazca-plate',
  'philippine-sea-plate',
  'arabian-plate',
]

describe('plate literature content', () => {
  it('covers every major plate and several key small plates', () => {
    expect(Object.keys(data.plates)).toHaveLength(18)
    expect(majors.every((id) => data.plates[id])).toBe(true)
    expect(data.plates['caribbean-plate']).toBeDefined()
    expect(data.plates['sunda-plate']).toBeDefined()
  })

  it('has non-empty prose and https references for every entry', () => {
    for (const plate of Object.values(data.plates)) {
      expect(plate.overview.length).toBeGreaterThan(0)
      expect(plate.features.length).toBeGreaterThan(0)
      expect(plate.boundaries.length).toBeGreaterThan(0)
      expect(plate.motion.length).toBeGreaterThan(10)
      expect(plate.sources.length).toBeGreaterThan(0)
      expect(plate.sources.every((source) => source.url.startsWith('https://'))).toBe(true)
      expect(plate.sources.every((source) => source.label.length > 0)).toBe(true)
    }
  })
})
