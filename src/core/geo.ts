/**
 * Spherical geometry and the land mask used by TerraShell.
 *
 * Everything here is framework-free and unit-tested; the renderer only consumes
 * these helpers. Coordinates are WGS84-like degrees: lon in [-180, 180],
 * lat in [-90, 90].
 */

export interface LonLat {
  lon: number
  lat: number
}

export interface Vec3 {
  x: number
  y: number
  z: number
}

export const DEG = Math.PI / 180
export const EARTH_RADIUS_KM = 6371.0088

export function clampLat(lat: number): number {
  return Math.max(-90, Math.min(90, lat))
}

export function normalizeLon(lon: number): number {
  const wrapped = (((lon + 180) % 360) + 360) % 360 - 180
  return Object.is(wrapped, -0) ? 0 : wrapped
}

/** Inverse of the UV mapping used by three's SphereGeometry. */
export function lonLatToVec3(p: LonLat, radius = 1): Vec3 {
  const phi = (p.lon + 180) * DEG
  const theta = (90 - clampLat(p.lat)) * DEG
  const sinTheta = Math.sin(theta)
  return {
    x: -radius * Math.cos(phi) * sinTheta,
    y: radius * Math.cos(theta),
    z: radius * Math.sin(phi) * sinTheta,
  }
}

export function vec3ToLonLat(v: Vec3): LonLat {
  const r = Math.hypot(v.x, v.y, v.z) || 1
  const lat = Math.asin(Math.max(-1, Math.min(1, v.y / r))) / DEG
  const lon = normalizeLon(Math.atan2(v.z, -v.x) / DEG - 180)
  return { lon, lat }
}

export function greatCircleDistanceKm(a: LonLat, b: LonLat): number {
  const va = lonLatToVec3(a)
  const vb = lonLatToVec3(b)
  const dot = va.x * vb.x + va.y * vb.y + va.z * vb.z
  const angle = Math.acos(Math.max(-1, Math.min(1, dot)))
  return angle * EARTH_RADIUS_KM
}

export function initialBearingDeg(a: LonLat, b: LonLat): number {
  const phi1 = a.lat * DEG
  const phi2 = b.lat * DEG
  const dLambda = (b.lon - a.lon) * DEG
  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)
  return (Math.atan2(y, x) / DEG + 360) % 360
}

export function formatLat(lat: number, digits = 2): string {
  const hemisphere = lat >= 0 ? 'N' : 'S'
  return `${Math.abs(lat).toFixed(digits)}°${hemisphere}`
}

export function formatLon(lon: number, digits = 2): string {
  const hemisphere = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lon).toFixed(digits)}°${hemisphere}`
}

export function formatLonLat(p: LonLat, digits = 2): string {
  return `${formatLat(p.lat, digits)} · ${formatLon(p.lon, digits)}`
}

export function formatDistanceKm(km: number): string {
  return km >= 1000 ? `${km.toFixed(0)} km` : `${km.toFixed(1)} km`
}

export function formatBearing(deg: number): string {
  const points = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
  const index = Math.round(((deg % 360) + 360) % 360 / 45) % 8
  return `${deg.toFixed(1)}° · ${points[index]}`
}

export function isNorthern(lat: number): boolean {
  return lat >= 0
}

export function isEastern(lon: number): boolean {
  return lon >= 0
}

/* ------------------------------------------------------------------ */
/* Land mask                                                           */
/* ------------------------------------------------------------------ */

export interface LandFile {
  kind: string
  version: number
  scale: number
  source: string
  /** Quantised [lon*scale, lat*scale, ...] rings. */
  rings: number[][]
}

export interface LandRing {
  points: Float64Array
  minLon: number
  minLat: number
  maxLon: number
  maxLat: number
}

export class LandIndex {
  readonly rings: LandRing[]
  readonly source: string

  constructor(file: LandFile) {
    this.source = file.source
    this.rings = file.rings
      .filter((ring) => ring.length >= 6)
      .map((ring) => {
        const points = new Float64Array(ring.length)
        let minLon = Infinity
        let minLat = Infinity
        let maxLon = -Infinity
        let maxLat = -Infinity
        for (let i = 0; i < ring.length; i += 2) {
          const lon = ring[i] * file.scale
          const lat = ring[i + 1] * file.scale
          points[i] = lon
          points[i + 1] = lat
          if (lon < minLon) minLon = lon
          if (lon > maxLon) maxLon = lon
          if (lat < minLat) minLat = lat
          if (lat > maxLat) maxLat = lat
        }
        return { points, minLon, minLat, maxLon, maxLat }
      })
  }

  isLand(lon: number, lat: number): boolean {
    for (const ring of this.rings) {
      if (lon < ring.minLon || lon > ring.maxLon || lat < ring.minLat || lat > ring.maxLat) {
        continue
      }
      if (pointInRing(lon, lat, ring.points)) return true
    }
    return false
  }
}

/** Even-odd ray casting on a closed ring of lon/lat pairs. */
export function pointInRing(lon: number, lat: number, points: Float64Array): boolean {
  const n = points.length
  let inside = false
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = points[i]
    const yi = points[i + 1]
    const xj = points[j]
    const yj = points[j + 1]
    if (yi > lat !== yj > lat) {
      const x = ((xj - xi) * (lat - yi)) / (yj - yi) + xi
      if (lon < x) inside = !inside
    }
  }
  return inside
}
