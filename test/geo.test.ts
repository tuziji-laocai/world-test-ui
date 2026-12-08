import { describe, expect, it } from 'vitest'
import {
  formatBearing,
  formatDistanceKm,
  formatLat,
  formatLon,
  greatCircleDistanceKm,
  initialBearingDeg,
  lonLatToVec3,
  normalizeLon,
  vec3ToLonLat,
} from '../src/core/geo'

describe('spherical geometry', () => {
  it('normalises longitudes into [-180, 180]', () => {
    expect(normalizeLon(190)).toBe(-170)
    expect(normalizeLon(-190)).toBe(170)
    expect(normalizeLon(540)).toBe(-180)
    expect(normalizeLon(0)).toBe(0)
  })

  it('round-trips lon/lat through vectors', () => {
    const points = [
      { lon: 0, lat: 0 },
      { lon: 116.4, lat: 39.9 },
      { lon: -74, lat: 40.7 },
      { lon: 151.2, lat: -33.9 },
      { lon: 179.9, lat: 65 },
    ]
    for (const point of points) {
      const vector = lonLatToVec3(point, 3)
      const back = vec3ToLonLat(vector)
      expect(back.lon).toBeCloseTo(point.lon, 6)
      expect(back.lat).toBeCloseTo(point.lat, 6)
    }
  })

  it('measures the Beijing–London great-circle distance', () => {
    const km = greatCircleDistanceKm({ lon: 116.4, lat: 39.9 }, { lon: -0.1, lat: 51.5 })
    expect(km).toBeGreaterThan(8000)
    expect(km).toBeLessThan(8300)
  })

  it('computes initial bearings', () => {
    expect(initialBearingDeg({ lon: 0, lat: 0 }, { lon: 90, lat: 0 })).toBeCloseTo(90, 5)
    expect(initialBearingDeg({ lon: 0, lat: 0 }, { lon: 0, lat: 60 })).toBeCloseTo(0, 5)
    expect(initialBearingDeg({ lon: 0, lat: 0 }, { lon: -90, lat: 0 })).toBeCloseTo(270, 5)
  })

  it('formats coordinates and measurements', () => {
    expect(formatLat(39.9)).toBe('39.90°N')
    expect(formatLat(-33.86)).toBe('33.86°S')
    expect(formatLon(116.4)).toBe('116.40°E')
    expect(formatLon(-74)).toBe('74.00°W')
    expect(formatDistanceKm(1234.56)).toBe('1235 km')
    expect(formatDistanceKm(12.34)).toBe('12.3 km')
    expect(formatBearing(90)).toContain('东')
  })
})
