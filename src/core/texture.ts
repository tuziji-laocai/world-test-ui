import type { LandIndex } from './geo'

export interface LandTextureOptions {
  width?: number
  height?: number
  ocean?: string
  land?: string
  coast?: string
}

/**
 * Paints an equirectangular texture where land is opaque and ocean is
 * translucent, so the far side of the globe remains faintly visible.
 */
export function createLandCanvas(index: LandIndex, options: LandTextureOptions = {}): HTMLCanvasElement {
  const width = options.width ?? 4096
  const height = options.height ?? width / 2
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is unavailable')

  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = options.ocean ?? 'rgba(13, 46, 66, 0.5)'
  ctx.fillRect(0, 0, width, height)

  const x = (lon: number): number => ((lon + 180) / 360) * width
  const y = (lat: number): number => ((90 - lat) / 180) * height

  ctx.fillStyle = options.land ?? 'rgba(205, 172, 112, 0.98)'
  ctx.strokeStyle = options.coast ?? 'rgba(255, 233, 184, 0.4)'
  ctx.lineWidth = Math.max(1.5, width / 2048)
  ctx.lineJoin = 'round'

  for (const ring of index.rings) {
    const points = ring.points
    ctx.beginPath()
    let started = false
    for (let i = 0; i < points.length; i += 2) {
      const px = x(points[i])
      const py = y(points[i + 1])
      if (!started) {
        ctx.moveTo(px, py)
        started = true
      } else {
        ctx.lineTo(px, py)
      }
    }
    if (!started) continue
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  return canvas
}
