import { describe, expect, it } from 'vitest'
import boundaryJson from '../data/plate-boundaries.json'

interface BoundaryFile {
  kind: string
  license: string
  segments: Array<{
    type: string
    class: string
    plateA: string
    plateB: string
    lengthKm: number
    points: number[]
  }>
}

const data = boundaryJson as unknown as BoundaryFile

describe('classified plate boundaries', () => {
  it('contains divergent, convergent and transform segments', () => {
    expect(data.segments).toHaveLength(241)
    const types = new Set(data.segments.map((segment) => segment.type))
    expect(types).toEqual(new Set(['divergent', 'convergent', 'transform']))
    expect(data.segments.every((segment) => segment.lengthKm > 0)).toBe(true)
  })

  it('keeps both adjacent plates and a class code', () => {
    expect(
      data.segments.every(
        (segment) =>
          /^[A-Z]{2}$/.test(segment.plateA) &&
          /^[A-Z]{2}$/.test(segment.plateB) &&
          /^[A-Z]{3}$/.test(segment.class),
      ),
    ).toBe(true)
  })
})
