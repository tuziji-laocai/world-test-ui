import * as THREE from 'three'
import { lonLatToVec3 } from '../core/geo'
import { BOUNDARY_STYLES, boundaryFeature, boundaryFile } from '../plates/boundaries'
import type { LayerPlugin } from '../core/types'

const RADIUS = 1.0035

/**
 * PB2002 boundaries, classified from PB2002_steps into divergent,
 * convergent and transform types. Attribution and licence live in
 * data/THIRD_PARTY.md.
 */
export const plateBoundariesLayer: LayerPlugin = {
  id: 'plate-boundaries',
  title: '板块边界',
  group: '构造',
  source: 'PB2002 板块边界（Bird 2003）',
  license: 'ODC-BY 1.0',
  updated: '2026-12',
  defaultVisible: false,
  color: '#9fb8cf',
  count: boundaryFile.segments.length,
  create() {
    const group = new THREE.Group()
    const pickables: THREE.Object3D[] = []

    boundaryFile.segments.forEach((segment, index) => {
      const style = BOUNDARY_STYLES[segment.type] ?? BOUNDARY_STYLES.other
      const points = segment.points
      const positions: number[] = []
      for (let i = 2; i < points.length; i += 2) {
        const a = lonLatToVec3({ lon: points[i - 2], lat: points[i - 1] }, RADIUS)
        const b = lonLatToVec3({ lon: points[i], lat: points[i + 1] }, RADIUS)
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      const material = new THREE.LineBasicMaterial({
        color: style.color,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
      const line = new THREE.LineSegments(geometry, material)
      line.userData.feature = boundaryFeature(segment, index)
      line.renderOrder = 7
      group.add(line)
      pickables.push(line)
    })

    return {
      object: group,
      pickables,
      dispose() {
        group.traverse((object) => {
          const mesh = object as THREE.Mesh
          if (mesh.geometry) mesh.geometry.dispose()
          const material = mesh.material
          if (Array.isArray(material)) material.forEach((item) => item.dispose())
          else if (material) material.dispose()
        })
      },
    }
  },
}
