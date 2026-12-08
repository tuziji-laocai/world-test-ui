import * as THREE from 'three'
import { definePlugin } from '../core/plugin'
import { lonLatToVec3 } from '../core/geo'
import type { LayerPlugin } from '../core/types'

const layer: LayerPlugin = {
  id: '__ID__',
  title: '__NAME__',
  defaultVisible: false,
  create() {
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= 128; i += 1) {
      const lon = -180 + (i / 128) * 360
      const v = lonLatToVec3({ lon, lat: 0 }, 1.004)
      points.push(new THREE.Vector3(v.x, v.y, v.z))
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    })
    const object = new THREE.LineLoop(geometry, material)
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

export default definePlugin({
  id: '__ID__',
  name: '__NAME__',
  apiVersion: 1,
  order: 20,
  setup({ app }) {
    app.registerLayer(layer)
  },
})
