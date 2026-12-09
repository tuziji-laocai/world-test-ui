import { DEG, clampLat, normalizeLon, type LonLat } from './geo'

/**
 * Subsolar point from the NOAA solar position equations. Accuracy is well
 * under a degree for visual use; no external ephemeris is needed.
 */
export function subsolarPoint(date: Date): LonLat {
  const julianDay = date.getTime() / 86400000 + 2440587.5
  const T = (julianDay - 2451545) / 36525

  const L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
  const eccentricity = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
  const Mrad = M * DEG

  const center =
    Math.sin(Mrad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mrad) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mrad) * 0.000289

  const trueLongitude = L0 + center
  const omega = 125.04 - 1934.136 * T
  const apparentLongitude = trueLongitude - 0.00569 - 0.00478 * Math.sin(omega * DEG)

  const meanObliquity =
    23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
  const obliquity = meanObliquity + 0.00256 * Math.cos(omega * DEG)

  const declination =
    Math.asin(Math.sin(obliquity * DEG) * Math.sin(apparentLongitude * DEG)) / DEG

  const y = Math.tan((obliquity * DEG) / 2) ** 2
  const L0rad = L0 * DEG
  const equationOfTimeMinutes =
    4 *
    (y * Math.sin(2 * L0rad) -
      2 * eccentricity * Math.sin(Mrad) +
      4 * eccentricity * y * Math.sin(Mrad) * Math.cos(2 * L0rad) -
      0.5 * y * y * Math.sin(4 * L0rad) -
      1.25 * eccentricity * eccentricity * Math.sin(2 * Mrad))

  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600 +
    date.getUTCMilliseconds() / 3600000

  const longitude = -15 * (utcHours - 12 + equationOfTimeMinutes / 60)

  return { lon: normalizeLon(longitude), lat: clampLat(declination) }
}
