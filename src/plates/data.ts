import raw from '../../data/plate-polygons.json'

export interface PlatePolygon {
  name: string
  code: string
  centerLon: number
  /** Flat quantised [lon*10, lat*10] rings. */
  rings: number[][]
}

export interface PlatePolygonFile {
  kind: string
  version: number
  scale: number
  source: string
  license: string
  attribution: string
  plates: Record<string, PlatePolygon>
}

export const platePolygons = raw as unknown as PlatePolygonFile

export function hasPlate(id: string): boolean {
  return Boolean(platePolygons.plates[id])
}
