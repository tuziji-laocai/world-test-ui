import { describe, expect, it } from 'vitest'
import { normalizeLon } from '../src/core/geo'
import { subsolarPoint } from '../src/core/solar'

describe('subsolar point', () => {
  it('sits near the equator at the March equinox', () => {
    const point = subsolarPoint(new Date('2026-03-20T12:00:00Z'))
    expect(Math.abs(point.lat)).toBeLessThan(1)
    expect(Math.abs(point.lon)).toBeLessThan(5)
  })

  it('reaches the tropics at the solstices', () => {
    const june = subsolarPoint(new Date('2026-06-21T12:00:00Z'))
    expect(june.lat).toBeGreaterThan(23)
    expect(june.lat).toBeLessThan(24)

    const december = subsolarPoint(new Date('2026-12-21T12:00:00Z'))
    expect(december.lat).toBeLessThan(-23)
    expect(december.lat).toBeGreaterThan(-24)
  })

  it('moves west about 15 degrees per hour', () => {
    const noon = subsolarPoint(new Date('2026-06-21T12:00:00Z'))
    const nextHour = subsolarPoint(new Date('2026-06-21T13:00:00Z'))
    expect(normalizeLon(nextHour.lon - noon.lon)).toBeCloseTo(-15, 0)
  })

  it('keeps the point inside valid ranges across a day', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const point = subsolarPoint(new Date(`2026-12-09T${String(hour).padStart(2, '0')}:00:00Z`))
      expect(point.lon).toBeGreaterThanOrEqual(-180)
      expect(point.lon).toBeLessThanOrEqual(180)
      expect(point.lat).toBeGreaterThanOrEqual(-90)
      expect(point.lat).toBeLessThanOrEqual(90)
    }
  })
})
