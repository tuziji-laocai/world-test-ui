import * as THREE from 'three'
import { lonLatToVec3, normalizeLon } from '../core/geo'
import { plateCatalog, type PlateInfo } from '../plates/catalog'

const MAJOR_FILL = 'rgba(183, 155, 255, 0.16)'
const MAJOR_LINE = 'rgba(183, 155, 255, 0.62)'
const SMALL_FILL = 'rgba(127, 214, 193, 0.09)'
const SMALL_LINE = 'rgba(127, 214, 193, 0.5)'
const SELECTED_FILL = 'rgba(255, 224, 138, 0.38)'
const SELECTED_LINE = '#ffe08a'

interface DrawOptions {
  selectedId?: string | null
  onlySelected?: boolean
}

function paintPlates(
  canvas: HTMLCanvasElement,
  options: DrawOptions = {},
): void {
  const width = canvas.width
  const height = canvas.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  ctx.lineJoin = 'round'

  const infos = [...plateCatalog]
  if (options.onlySelected) {
    const selected = plateCatalog.find((info) => info.id === options.selectedId)
    if (!selected) return
    infos.length = 0
    infos.push(selected)
  } else {
    infos.sort((a, b) => {
      if (a.id === options.selectedId) return 1
      if (b.id === options.selectedId) return -1
      return 0
    })
  }

  for (const info of infos) {
    const selected = info.id === options.selectedId
    const fill = selected ? SELECTED_FILL : info.meta.major ? MAJOR_FILL : SMALL_FILL
    const line = selected ? SELECTED_LINE : info.meta.major ? MAJOR_LINE : SMALL_LINE
    const center = info.polygon.centerLon
    const scale = 0.1

    for (const ring of info.polygon.rings) {
      const points: Array<[number, number]> = []
      let previous = center
      for (let i = 0; i < ring.length; i += 2) {
        const lon = ring[i] * scale
        const lat = ring[i + 1] * scale
        const unwrapped = center + normalizeLon(lon - center)
        // Keep the path continuous even when a ring crosses the dateline.
        if (points.length > 0) {
          const delta = unwrapped - previous
          previous += normalizeLon(delta)
        } else {
          previous = unwrapped
        }
        points.push([previous, lat])
      }
      if (points.length < 3) continue
      for (const offset of [-width, 0, width]) {
        ctx.beginPath()
        points.forEach(([lon, lat], index) => {
          const x = ((lon + 180) / 360) * width + offset
          const y = ((90 - lat) / 180) * height
          if (index === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
        ctx.strokeStyle = line
        ctx.lineWidth = selected ? 2.6 : 1.1
        ctx.stroke()
      }
    }
  }
}

export function createPlateOverlayMesh(): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  paintPlates(canvas)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 2
  const geometry = new THREE.SphereGeometry(1.002, 96, 64)
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 5
  return mesh
}

export function createPlateHighlightMesh(id: string): THREE.Mesh | null {
  const info = plateCatalog.find((item) => item.id === id)
  if (!info) return null
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  paintPlates(canvas, { selectedId: id, onlySelected: true })

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const geometry = new THREE.SphereGeometry(1.006, 96, 64)
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 6
  return mesh
}

function createLabelSprite(info: PlateInfo): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = '600 64px "PingFang SC", "Noto Sans SC", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 10
    ctx.strokeStyle = 'rgba(4, 10, 18, 0.85)'
    ctx.strokeText(info.name, 256, 66)
    ctx.fillStyle = info.meta.major ? '#e8dcff' : '#c9fff4'
    ctx.fillText(info.name, 256, 66)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    opacity: 0.95,
  })
  const sprite = new THREE.Sprite(material)
  sprite.center.set(0.5, 0.5)
  sprite.scale.set(0.3, 0.075, 1)
  sprite.renderOrder = 10
  return sprite
}

export function addPlateOverlay(group: THREE.Group): () => void {
  const mesh = createPlateOverlayMesh()
  group.add(mesh)
  const labels: THREE.Sprite[] = []
  for (const info of plateCatalog.filter((item) => item.meta.major)) {
    if (!info.entry.location) continue
    const sprite = createLabelSprite(info)
    const vector = lonLatToVec3(info.entry.location, 1.03)
    sprite.position.set(vector.x, vector.y, vector.z)
    group.add(sprite)
    labels.push(sprite)
  }

  return () => {
    group.remove(mesh)
    for (const label of labels) group.remove(label)
    disposePlateObject(mesh)
    for (const label of labels) disposePlateObject(label)
  }
}

export function disposePlateObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined
    const list = Array.isArray(material) ? material : material ? [material] : []
    for (const item of list) {
      const map = (item as THREE.MeshBasicMaterial).map
      map?.dispose()
      item.dispose()
    }
  })
}
