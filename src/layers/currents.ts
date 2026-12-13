import * as THREE from 'three'
import { lonLatToVec3 } from '../core/geo'
import type { LayerInstance, LayerPlugin, MapFeature } from '../core/types'

export interface CurrentLine {
  name: string
  kind: 'warm' | 'cold'
  ocean: string
  points: number[]
  summary: string
  major?: boolean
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

function makeCurrentLabel(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 48
  const ctx = canvas.getContext('2d')
  if (!ctx) return new THREE.Sprite()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = '600 22px "PingFang SC", "Noto Sans SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)'
  ctx.shadowBlur = 5
  ctx.fillStyle = '#f1fbff'
  ctx.fillText(text, 128, 23)
  ctx.shadowBlur = 0
  ctx.fillStyle = color
  ctx.fillRect(128 - Math.max(16, text.length * 11), 40, Math.max(32, text.length * 22), 2)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthTest: true,
    depthWrite: false,
  })
  const sprite = new THREE.Sprite(material)
  sprite.scale.set(0.38, 0.071, 1)
  const world = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const toCamera = new THREE.Vector3()
  sprite.onBeforeRender = (_renderer, _scene, camera) => {
    sprite.getWorldPosition(world)
    normal.copy(world).normalize()
    toCamera.copy(camera.position).sub(world).normalize()
    material.opacity = normal.dot(toCamera) > 0.42 ? 1 : 0
  }
  return sprite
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
      let instance: LayerInstance

      const load = async (): Promise<void> => {
        if (loaded) return
        if (loading) return loading
        loading = (async () => {
          const lines = await loadCurrents()
          const pickables: THREE.Object3D[] = []
          const tubeGeometries: THREE.BufferGeometry[] = []
          const tubeMaterials: THREE.Material[] = []
          const coneGeometries: THREE.BufferGeometry[] = []
          const coneMaterials: THREE.Material[] = []
          for (let index = 0; index < lines.length; index += 1) {
            const line = lines[index]
            const feature = currentFeature(line, index)
            const color = currentColor(line.kind)
            const points: THREE.Vector3[] = []
            for (let i = 0; i < line.points.length; i += 2) {
              const v = lonLatToVec3(
                { lon: line.points[i], lat: line.points[i + 1] },
                1.012,
              )
              points.push(new THREE.Vector3(v.x, v.y, v.z))
            }
            if (points.length < 2) continue
            const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
            const haloGeometry = new THREE.TubeGeometry(curve, 64, 0.0095, 5, false)
            const haloMaterial = new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.12,
              depthWrite: false,
            })
            const halo = new THREE.Mesh(haloGeometry, haloMaterial)
            halo.renderOrder = 6
            group.add(halo)

            const geometry = new THREE.TubeGeometry(curve, 64, 0.0055, 5, false)
            const material = new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.96,
              depthWrite: false,
            })
            const tube = new THREE.Mesh(geometry, material)
            tube.renderOrder = 7
            tube.userData.feature = feature
            group.add(tube)
            pickables.push(tube)
            tubeGeometries.push(geometry)
            tubeMaterials.push(material)

            if (line.major) {
              const sprite = makeCurrentLabel(line.name, color)
              const labelPoint = curve.getPoint(0.56).normalize().multiplyScalar(1.045)
              sprite.position.copy(labelPoint)
              sprite.renderOrder = 9
              group.add(sprite)
            }

            const point = curve.getPoint(0.9)
            const tangent = curve.getTangent(0.9).normalize()
            if (tangent.lengthSq() > 0) {
              const normal = point.clone().normalize()
              const side = new THREE.Vector3().crossVectors(tangent, normal).normalize()
              const tip = point.clone().addScaledVector(tangent, 0.026)
              const base = point.clone().addScaledVector(tangent, -0.008)
              const left = base.clone().addScaledVector(side, 0.012)
              const right = base.clone().addScaledVector(side, -0.012)
              const arrowGeometry = new THREE.BufferGeometry().setFromPoints([tip, left, right])
              const arrowMaterial = new THREE.MeshBasicMaterial({
                color,
                transparent: true,
                opacity: 0.95,
                depthWrite: false,
                side: THREE.DoubleSide,
              })
              const arrow = new THREE.Mesh(arrowGeometry, arrowMaterial)
              arrow.renderOrder = 8
              group.add(arrow)
              coneGeometries.push(arrowGeometry)
              coneMaterials.push(arrowMaterial)
            }
          }
          instance.pickables = pickables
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
          group.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose()
              const material = child.material
              if (Array.isArray(material)) material.forEach((item) => item.dispose())
              else material.dispose()
            }
            if (child instanceof THREE.Sprite) {
              const material = child.material
              material.map?.dispose()
              material.dispose()
            }
          })
          group.clear()
        },
      }
      return instance
    },
  }
}
