import * as THREE from 'three'
import { lonLatToVec3 } from '../core/geo'
import type { LayerPlugin } from '../core/types'

export const graticuleLayer: LayerPlugin = {
  id: 'graticule',
  title: '经纬网',
  group: '底图',
  source: '程序生成 · WGS84 经纬网',
  defaultVisible: true,
  color: '#6fc2ff',
  create() {
    const positions: number[] = []
    const radius = 1.003

    const segment = (a: [number, number], b: [number, number]): void => {
      const va = lonLatToVec3({ lon: a[0], lat: a[1] }, radius)
      const vb = lonLatToVec3({ lon: b[0], lat: b[1] }, radius)
      positions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z)
    }

    for (let lat = -60; lat <= 60; lat += 30) {
      for (let lon = -180; lon < 180; lon += 3) {
        segment([lon, lat], [lon + 3, lat])
      }
    }
    for (let lon = -180; lon < 180; lon += 30) {
      for (let lat = -90; lat < 90; lat += 3) {
        segment([lon, lat], [lon, lat + 3])
      }
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    const material = new THREE.LineBasicMaterial({
      color: 0x9fd2ff,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
    const object = new THREE.LineSegments(geometry, material)
    object.renderOrder = 5

    return {
      object,
      dispose() {
        geometry.dispose()
        material.dispose()
      },
    }
  },
}
