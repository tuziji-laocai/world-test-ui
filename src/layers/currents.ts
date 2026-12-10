import * as THREE from 'three'
import { lonLatToVec3 } from '../core/geo'
import type { LayerInstance, LayerPlugin, MapFeature } from '../core/types'

export interface CurrentLine {
  name: string
  kind: 'warm' | 'cold'
  ocean: string
  points: number[]
  summary: string
}

export const CURRENT_COUNT = 20

export async function loadCurrents(): Promise<CurrentLine[]> {
  const mod = await import('../../data/currents.json')
  return (mod.default as unknown as { currents: CurrentLine[] }).currents
}

export function currentColor(kind: CurrentLine['kind']): string {
  return kind === 'warm' ? '#ff8a5c' : '#6fb8ff'
}

export function currentFeature(line: CurrentLine, index: number): MapFeature {
  return {
    id: `current-${index}`,
    lonLat: { lon: line.points[0], lat: line.points[1] },
    details: {
      title: line.name,
      kind: 'knowledge',
      rows: [
        { label: '类型', value: line.kind === 'warm' ? '暖流' : '寒流' },
        { label: '海域', value: line.ocean },
        { label: '方向', value: '沿折线箭头方向' },
      ],
      note: `${line.summary}\n来源：NOAA Ocean Service / PMEL 主要表层洋流，路径为简化示意`,
    },
  }
}

export function createCurrentLayer(): LayerPlugin {
  return {
    id: 'currents',
    title: '主要洋流',
    group: '海洋',
    source: 'NOAA Ocean Service / PMEL major surface currents, simplified schematic',
    license: 'NOAA public domain; paths simplified by TerraShell',
    updated: '2026-12',
    color: '#ff8a5c',
    count: CURRENT_COUNT,
    defaultVisible: false,
    create() {
      const group = new THREE.Group()
      let loaded = false
      let loading: Promise<void> | null = null
      let lineObject: THREE.LineSegments | null = null
      let lineGeometry: THREE.BufferGeometry | null = null
      let lineMaterial: THREE.LineBasicMaterial | null = null
      const coneGeometries: THREE.BufferGeometry[] = []
      const coneMaterials: THREE.Material[] = []
      let instance: LayerInstance

      const load = async (): Promise<void> => {
        if (loaded) return
        if (loading) return loading
        loading = (async () => {
          const lines = await loadCurrents()
          const positions: number[] = []
          const colors: number[] = []
          const featureBySegment: MapFeature[] = []
          const color = new THREE.Color()
          for (let index = 0; index < lines.length; index += 1) {
            const line = lines[index]
            const feature = currentFeature(line, index)
            color.set(currentColor(line.kind))
            const points = line.points
            let lastA: THREE.Vector3 | null = null
            let lastB: THREE.Vector3 | null = null
            for (let i = 2; i < points.length; i += 2) {
              if (Math.abs(points[i] - points[i - 2]) > 180) continue
              const av = lonLatToVec3({ lon: points[i - 2], lat: points[i - 1] }, 1.01)
              const bv = lonLatToVec3({ lon: points[i], lat: points[i + 1] }, 1.01)
              const a = new THREE.Vector3(av.x, av.y, av.z)
              const b = new THREE.Vector3(bv.x, bv.y, bv.z)
              positions.push(a.x, a.y, a.z, b.x, b.y, b.z)
              colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
              featureBySegment.push(feature)
              lastA = a
              lastB = b
            }
            if (lastA && lastB) {
              const direction = lastB.clone().sub(lastA)
              if (direction.lengthSq() > 0) {
                const geometry = new THREE.ConeGeometry(0.009, 0.026, 6)
                const material = new THREE.MeshBasicMaterial({
                  color: currentColor(line.kind),
                  transparent: true,
                  opacity: 1,
                  depthWrite: false,
                })
                const cone = new THREE.Mesh(geometry, material)
                cone.position.copy(lastB)
                cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize())
                cone.renderOrder = 7
                group.add(cone)
                coneGeometries.push(geometry)
                coneMaterials.push(material)
              }
            }
          }
          lineGeometry = new THREE.BufferGeometry()
          lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
          lineGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
          lineMaterial = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.86,
            depthWrite: false,
          })
          lineObject = new THREE.LineSegments(lineGeometry, lineMaterial)
          lineObject.renderOrder = 6
          lineObject.userData.featureBySegment = featureBySegment
          group.add(lineObject)
          instance.pickables = [lineObject]
          loaded = true
        })().finally(() => {
          loading = null
        })
        return loading
      }

      instance = {
        object: group,
        pickables: [],
        setVisible(visible) {
          if (visible) return load()
          return undefined
        },
        dispose() {
          if (lineObject) group.remove(lineObject)
          lineGeometry?.dispose()
          lineMaterial?.dispose()
          for (const geometry of coneGeometries) geometry.dispose()
          for (const material of coneMaterials) material.dispose()
        },
      }
      return instance
    },
  }
}
