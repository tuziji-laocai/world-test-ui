import { DEG, normalizeLon } from '../core/geo'
import { platePolygons, type PlatePolygon } from '../plates/data'

type Point = [number, number]

interface PreparedPlate {
  rings: Point[][]
  minLon: number
  maxLon: number
  minLat: number
  maxLat: number
  midLat: number
  lonFactor: number
}

interface CanvasView {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
}

function setupCanvas(canvas: HTMLCanvasElement): CanvasView {
  const rect = canvas.getBoundingClientRect()
  const width = Math.max(260, Math.round(rect.width || 480))
  const height = Math.max(200, Math.round(rect.height || 360))
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas is unavailable')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, width, height }
}

function prepare(plate: PlatePolygon): PreparedPlate {
  const scale = platePolygons.scale
  const center = plate.centerLon
  const rings = plate.rings.map((ring) => {
    const points: Point[] = []
    for (let i = 0; i < ring.length; i += 2) {
      const lon = ring[i] * scale
      const lat = ring[i + 1] * scale
      points.push([center + normalizeLon(lon - center), lat])
    }
    return points
  })

  let minLon = Infinity
  let maxLon = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  for (const ring of rings) {
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
  }
  const midLat = (minLat + maxLat) / 2
  return {
    rings,
    minLon,
    maxLon,
    minLat,
    maxLat,
    midLat,
    lonFactor: Math.max(0.2, Math.cos(midLat * DEG)),
  }
}

type Projector = (lon: number, lat: number) => Point

function makeProjector(prepared: PreparedPlate, width: number, height: number): Projector {
  const padding = 22
  const spanLon = Math.max(1, prepared.maxLon - prepared.minLon) * prepared.lonFactor
  const spanLat = Math.max(1, prepared.maxLat - prepared.minLat)
  const scale = Math.min((width - padding * 2) / spanLon, (height - padding * 2) / spanLat)
  const drawWidth = spanLon * scale
  const drawHeight = spanLat * scale
  const offsetX = (width - drawWidth) / 2
  const offsetY = (height - drawHeight) / 2
  return (lon, lat) => [
    offsetX + (lon - prepared.minLon) * prepared.lonFactor * scale,
    offsetY + (prepared.maxLat - lat) * scale,
  ]
}

function traceRings(
  ctx: CanvasRenderingContext2D,
  rings: Point[][],
  project: Projector,
): void {
  ctx.beginPath()
  for (const ring of rings) {
    ring.forEach(([lon, lat], index) => {
      const [x, y] = project(lon, lat)
      if (index === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
  }
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  prepared: PreparedPlate,
  project: Projector,
  width: number,
  height: number,
): void {
  const span = prepared.maxLon - prepared.minLon
  const step = span > 180 ? 30 : span > 80 ? 20 : 10
  ctx.strokeStyle = '#d8cdb8'
  ctx.lineWidth = 0.7
  ctx.fillStyle = '#9b8b72'
  ctx.font = '9px ui-sans-serif, system-ui, sans-serif'

  const firstLon = Math.ceil(prepared.minLon / step) * step
  for (let lon = firstLon; lon <= prepared.maxLon; lon += step) {
    const [x] = project(lon, prepared.midLat)
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
    ctx.fillText(`${Math.round(normalizeLon(lon))}°`, x + 2, height - 4)
  }

  const firstLat = Math.ceil(prepared.minLat / step) * step
  for (let lat = firstLat; lat <= prepared.maxLat; lat += step) {
    const [, y] = project(prepared.minLon, lat)
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
    ctx.fillText(`${Math.round(lat)}°`, 3, y - 2)
  }
}

function terrainColor(value: number): string {
  if (value < 0.22) return '#8db88a'
  if (value < 0.4) return '#cfcb91'
  if (value < 0.58) return '#d9b477'
  if (value < 0.75) return '#bb8b61'
  if (value < 0.9) return '#a9785a'
  return '#efe8dc'
}

function hashNoise(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 362437)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hashNoise(xi, yi, seed)
  const b = hashNoise(xi + 1, yi, seed)
  const c = hashNoise(xi, yi + 1, seed)
  const d = hashNoise(xi + 1, yi + 1, seed)
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v
}

function fbm(x: number, y: number, seed: number): number {
  let value = 0
  let amplitude = 0.5
  let frequency = 1
  for (let i = 0; i < 4; i += 1) {
    value += amplitude * valueNoise(x * frequency, y * frequency, seed)
    frequency *= 2
    amplitude *= 0.5
  }
  return value
}

function seedFor(code: string): number {
  let seed = 17
  for (let i = 0; i < code.length; i += 1) seed = (Math.imul(seed, 31) + code.charCodeAt(i)) >>> 0
  return seed
}

function terrain(lon: number, lat: number, prepared: PreparedPlate, seed: number): number {
  const spanLon = Math.max(1e-6, prepared.maxLon - prepared.minLon)
  const spanLat = Math.max(1e-6, prepared.maxLat - prepared.minLat)
  const u = (lon - prepared.minLon) / spanLon
  const v = (lat - prepared.minLat) / spanLat
  const noise = fbm(u * 4.5 + (seed % 13), v * 4.5 + (seed % 7), seed)
  const ridge = 0.5 + 0.5 * Math.sin((u * 2 + v * 1.6) * Math.PI * 2 + (seed % 97))
  return Math.max(0, Math.min(1, 0.12 + noise * 0.68 + ridge * 0.2))
}

export function drawPlatePlan(canvas: HTMLCanvasElement, plate: PlatePolygon): void {
  const { ctx, width, height } = setupCanvas(canvas)
  const prepared = prepare(plate)
  const project = makeProjector(prepared, width, height)

  ctx.fillStyle = '#f6f1e6'
  ctx.fillRect(0, 0, width, height)
  drawGrid(ctx, prepared, project, width, height)

  ctx.save()
  traceRings(ctx, prepared.rings, project)
  ctx.fillStyle = 'rgba(164, 138, 94, 0.22)'
  ctx.fill()
  ctx.strokeStyle = '#6a4b2c'
  ctx.lineWidth = 1.7
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = '#7b6a51'
  ctx.font = '10px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText('板块轮廓 · 等距圆柱', 8, 14)
}

export function drawPlateContour(canvas: HTMLCanvasElement, plate: PlatePolygon): void {
  const { ctx, width, height } = setupCanvas(canvas)
  const prepared = prepare(plate)
  const project = makeProjector(prepared, width, height)
  const seed = seedFor(plate.code)

  ctx.fillStyle = '#f6f1e6'
  ctx.fillRect(0, 0, width, height)

  ctx.save()
  traceRings(ctx, prepared.rings, project)
  ctx.clip()

  const cols = 200
  const rows = 140
  const values: number[][] = []
  for (let j = 0; j <= rows; j += 1) {
    const row: number[] = []
    const lat = prepared.maxLat - (j / rows) * (prepared.maxLat - prepared.minLat)
    for (let i = 0; i <= cols; i += 1) {
      const lon =
        prepared.minLon + (i / cols) * (prepared.maxLon - prepared.minLon)
      row.push(terrain(lon, lat, prepared, seed))
    }
    values.push(row)
  }

  // Hypsometric fill.
  for (let j = 0; j < rows; j += 1) {
    const latTop = prepared.maxLat - (j / rows) * (prepared.maxLat - prepared.minLat)
    const latBottom =
      prepared.maxLat - ((j + 1) / rows) * (prepared.maxLat - prepared.minLat)
    for (let i = 0; i < cols; i += 1) {
      const lonLeft =
        prepared.minLon + (i / cols) * (prepared.maxLon - prepared.minLon)
      const lonRight =
        prepared.minLon + ((i + 1) / cols) * (prepared.maxLon - prepared.minLon)
      const value = (values[j][i] + values[j][i + 1] + values[j + 1][i] + values[j + 1][i + 1]) / 4
      const [x0, y0] = project(lonLeft, latTop)
      const [x1, y1] = project(lonRight, latBottom)
      ctx.fillStyle = terrainColor(value)
      ctx.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0))
    }
  }

  // Marching-squares contour lines.
  const levels = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]
  ctx.strokeStyle = 'rgba(78, 52, 26, 0.72)'
  ctx.lineWidth = 0.9
  for (let j = 0; j < rows; j += 1) {
    const latTop = prepared.maxLat - (j / rows) * (prepared.maxLat - prepared.minLat)
    const latBottom =
      prepared.maxLat - ((j + 1) / rows) * (prepared.maxLat - prepared.minLat)
    for (let i = 0; i < cols; i += 1) {
      const lonLeft =
        prepared.minLon + (i / cols) * (prepared.maxLon - prepared.minLon)
      const lonRight =
        prepared.minLon + ((i + 1) / cols) * (prepared.maxLon - prepared.minLon)
      const corners = [
        { value: values[j][i], point: project(lonLeft, latTop) },
        { value: values[j][i + 1], point: project(lonRight, latTop) },
        { value: values[j + 1][i + 1], point: project(lonRight, latBottom) },
        { value: values[j + 1][i], point: project(lonLeft, latBottom) },
      ]
      for (const level of levels) {
        const crossings: Point[] = []
        for (let k = 0; k < 4; k += 1) {
          const a = corners[k]
          const b = corners[(k + 1) % 4]
          if ((a.value < level && b.value >= level) || (b.value < level && a.value >= level)) {
            const t = (level - a.value) / (b.value - a.value || 1)
            crossings.push([
              a.point[0] + (b.point[0] - a.point[0]) * t,
              a.point[1] + (b.point[1] - a.point[1]) * t,
            ])
          }
        }
        if (crossings.length === 2) {
          ctx.beginPath()
          ctx.moveTo(crossings[0][0], crossings[0][1])
          ctx.lineTo(crossings[1][0], crossings[1][1])
          ctx.stroke()
        } else if (crossings.length === 4) {
          for (const pair of [
            [0, 1],
            [2, 3],
          ]) {
            ctx.beginPath()
            ctx.moveTo(crossings[pair[0]][0], crossings[pair[0]][1])
            ctx.lineTo(crossings[pair[1]][0], crossings[pair[1]][1])
            ctx.stroke()
          }
        }
      }
    }
  }
  ctx.restore()

  ctx.save()
  traceRings(ctx, prepared.rings, project)
  ctx.strokeStyle = '#5b4026'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = 'rgba(90, 70, 45, 0.7)'
  ctx.font = '10px ui-sans-serif, system-ui, sans-serif'
  ctx.fillText('示意等高线 · 绿低 · 暖高 · 非真实高程', 8, height - 8)
}
