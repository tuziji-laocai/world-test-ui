import * as THREE from 'three'
import plateJson from '../../data/plate-boundaries.json'
import { lonLatToVec3 } from '../core/geo'
import type { LayerPlugin } from '../core/types'

interface PlateBoundaryFile {
  segments: Array<{ kind: string; points: number[] }>
}

const file = plateJson as unknown as PlateBoundaryFile

const COLORS: Record<string, THREE.Color> = {
  boundary: new THREE.Color('#9fb8cf'),
  subduction: new THREE.Color('#ff8a5c'),
}

const RADIUS = 1.0035

/**
 * PB2002 boundaries, recoloured by the two classes the source GeoJSON keeps:
 * generic boundaries and subduction zones. Attribution and licence live in
 * data/THIRD_PARTY.md.
 */
export const plateBoundariesLayer: LayerPlugin = {
  id: 'plate-boundaries',
  title: '板块边界',
  defaultVisible: false,
  color: '#9fb8cf',
  create() {
    const positions: number[] = []
    const colors: number[] = []

    for (const segment of file.segments) {
      const color = COLORS[segment.kind] ?? COLORS.boundary
      const points = segment.points
      for (let i = 2; i < points.length; i += 2) {
        const a = lonLatToVec3({ lon: points[i - 2], lat: points[i - 1] }, RADIUS)
        const b = lonLatToVec3({ lon: points[i], lat: points[i + 1] }, RADIUS)
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
      }
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
    const object = new THREE.LineSegments(geometry, material)
    object.renderOrder = 6

    return {
      object,
      dispose() {
        geometry.dispose()
        material.dispose()
      },
    }
  },
}
