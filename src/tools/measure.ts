import * as THREE from 'three'
import {
  formatBearing,
  formatDistanceKm,
  formatLonLat,
  greatCircleDistanceKm,
  initialBearingDeg,
  lonLatToVec3,
  type LonLat,
} from '../core/geo'
import type { ToolHost, ToolPlugin } from '../core/types'

/**
 * Example third-party-style tool: the host knows nothing about measurement,
 * it only exposes picking, overlays and the details rail. Copy this file to
 * build a new tool.
 */
export function createMeasureTool(): ToolPlugin {
  let first: LonLat | null = null
  let overlay: THREE.Group | null = null
  let host: ToolHost | null = null

  const clearOverlay = (): void => {
    if (!overlay) return
    host?.removeOverlay(overlay)
    overlay.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const material = mesh.material
      if (Array.isArray(material)) material.forEach((item) => item.dispose())
      else if (material) material.dispose()
    })
    overlay = null
  }

  const drawArc = (a: LonLat, b: LonLat): void => {
    clearOverlay()
    if (!host) return
    const group = new THREE.Group()
    const av = lonLatToVec3(a)
    const bv = lonLatToVec3(b)
    const va = new THREE.Vector3(av.x, av.y, av.z).normalize()
    const vb = new THREE.Vector3(bv.x, bv.y, bv.z).normalize()
    const angle = va.angleTo(vb)
    const segments = 96
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments
      const weightA = angle < 1e-6 ? 1 - t : Math.sin((1 - t) * angle) / Math.sin(angle)
      const weightB = angle < 1e-6 ? t : Math.sin(t * angle) / Math.sin(angle)
      const point = va.clone().multiplyScalar(weightA).add(vb.clone().multiplyScalar(weightB))
      point.normalize().multiplyScalar(1.006 + Math.sin(Math.PI * t) * 0.04)
      points.push(point)
    }
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(points)
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x7fe6ff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
    const line = new THREE.Line(lineGeometry, lineMaterial)
    line.renderOrder = 7
    group.add(line)

    const dotGeometry = new THREE.SphereGeometry(0.009, 12, 12)
    const dotMaterial = new THREE.MeshBasicMaterial({ color: 0xffd27a })
    for (const endpoint of [va, vb]) {
      const dot = new THREE.Mesh(dotGeometry.clone(), dotMaterial.clone())
      dot.position.copy(endpoint.clone().normalize().multiplyScalar(1.007))
      dot.renderOrder = 7
      group.add(dot)
    }
    host.addOverlay(group)
    overlay = group
  }

  return {
    id: 'measure',
    title: '测距',
    hint: '点击两点，测量大圆距离与初始方位',
    cursor: 'crosshair',
    plugin: true,
    onActivate(nextHost) {
      host = nextHost
      first = null
      clearOverlay()
      nextHost.setSelection(null)
      nextHost.setStatus('点击第一点')
    },
    onDeactivate() {
      clearOverlay()
      first = null
      host?.clearDetails()
      host?.setSelection(null)
      host = null
    },
    onPointerUp(sample, activeHost) {
      if (!sample.lonLat) return
      const point = sample.lonLat
      if (!first) {
        first = point
        activeHost.setSelection(point)
        activeHost.showDetails({
          title: '大圆测距',
          kind: 'measure',
          rows: [{ label: '起点', value: formatLonLat(point) }],
          note: '再点击一次选择终点',
        })
        activeHost.setStatus('已选起点，点击终点')
        return
      }
      const start = first
      first = null
      drawArc(start, point)
      activeHost.setSelection(point)
      activeHost.showDetails({
        title: '大圆测距',
        kind: 'measure',
        rows: [
          { label: '起点', value: formatLonLat(start) },
          { label: '终点', value: formatLonLat(point) },
          { label: '大圆距离', value: formatDistanceKm(greatCircleDistanceKm(start, point)) },
          { label: '初始方位', value: formatBearing(initialBearingDeg(start, point)) },
        ],
        note: '再次点击开始新一次测量',
      })
      activeHost.setStatus('测量完成，再次点击重新测量')
    },
  }
}
