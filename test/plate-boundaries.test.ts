import { describe, expect, it } from 'vitest'
import boundariesJson from '../data/plate-boundaries.json'

interface BoundaryFile {
  kind: string
  version: number
  license: string
  attribution: string
  segments: Array<{ kind: string; points: number[] }>
}

const data = boundariesJson as unknown as BoundaryFile

describe('PB2002 plate boundaries', () => {
  it('declares provenance and licence', () => {
    expect(data.kind).toBe('terrashell-plate-boundaries')
    expect(data.license).toBe('ODC-BY-1.0')
    expect(data.attribution).toContain('Peter Bird')
    expect(data.segments.length).toBeGreaterThan(200)
  })

  it('keeps coordinates in range and rings the antimeridian cleanly', () => {
    let subduction = 0
    let other = 0
    for (const segment of data.segments) {
      if (segment.kind === 'subduction') subduction += 1
      else other += 1
      expect(segment.points.length % 2).toBe(0)
      expect(segment.points.length).toBeGreaterThanOrEqual(4)
      for (let i = 0; i < segment.points.length; i += 2) {
        expect(segment.points[i]).toBeGreaterThanOrEqual(-180)
        expect(segment.points[i]).toBeLessThanOrEqual(180)
        expect(segment.points[i + 1]).toBeGreaterThanOrEqual(-90)
        expect(segment.points[i + 1]).toBeLessThanOrEqual(90)
        if (i >= 2) {
          expect(Math.abs(segment.points[i] - segment.points[i - 2])).toBeLessThanOrEqual(180)
        }
      }
    }
    expect(subduction).toBeGreaterThan(0)
    expect(other).toBeGreaterThan(0)
  })
})
