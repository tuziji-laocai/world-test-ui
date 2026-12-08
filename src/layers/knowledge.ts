import * as THREE from 'three'
import { formatLat, formatLon, lonLatToVec3 } from '../core/geo'
import type { LayerPlugin, MapFeature } from '../core/types'
import type { KnowledgeEntry } from '../knowledge/types'

const RADIUS = 1.012
const DOT_RADIUS = 0.012
const HIT_RADIUS = 0.026

/**
 * Turns one category of knowledge entries into a point layer. Adding a new
 * category to data/knowledge/*.json creates another one of these automatically
 * through the knowledge plugin.
 */
export function createKnowledgeLayer(
  category: string,
  entries: KnowledgeEntry[],
  color: string,
): LayerPlugin {
  return {
    id: `knowledge.${category}`,
    title: category,
    color,
    defaultVisible: false,
    create() {
      const group = new THREE.Group()
      const pickables: THREE.Object3D[] = []

      for (const entry of entries) {
        if (!entry.location) continue
        const location = entry.location
        const vector = lonLatToVec3(location, RADIUS)
        const position = new THREE.Vector3(vector.x, vector.y, vector.z)

        const dotGeometry = new THREE.SphereGeometry(DOT_RADIUS, 12, 12)
        const dotMaterial = new THREE.MeshBasicMaterial({ color })
        const dot = new THREE.Mesh(dotGeometry, dotMaterial)
        dot.position.copy(position)
        dot.renderOrder = 8
        group.add(dot)

        const haloGeometry = new THREE.SphereGeometry(DOT_RADIUS * 2.2, 12, 12)
        const haloMaterial = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
        const halo = new THREE.Mesh(haloGeometry, haloMaterial)
        halo.position.copy(position)
        halo.renderOrder = 7
        group.add(halo)

        const feature: MapFeature = {
          id: entry.id,
          lonLat: location,
          details: {
            title: entry.name,
            kind: 'knowledge',
            rows: [
              { label: '分类', value: entry.categoryPath.join(' / ') },
              { label: '纬度', value: formatLat(location.lat) },
              { label: '经度', value: formatLon(location.lon) },
            ],
            note: `${entry.summary}\n来源：${entry.source}`,
          },
        }

        // Invisible, slightly larger hit target; the host raycasts these.
        const hitGeometry = new THREE.SphereGeometry(HIT_RADIUS, 8, 8)
        const hitMaterial = new THREE.MeshBasicMaterial({
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
        const hit = new THREE.Mesh(hitGeometry, hitMaterial)
        hit.position.copy(position)
        hit.userData.feature = feature
        hit.renderOrder = 8
        group.add(hit)
        pickables.push(hit)
      }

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
}
