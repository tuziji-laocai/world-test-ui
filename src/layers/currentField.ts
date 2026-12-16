import * as THREE from 'three'
import { normalizeLon } from '../core/geo'
import type { LayerInstance, LayerPlugin, MapFeature } from '../core/types'

export interface CurrentFieldLevel {
  id: string
  bbox: [number, number, number, number]
  nx: number
  ny: number
  lon0: number
  lat0: number
  dlon: number
  dlat: number
  scale: number
  offset: number
  missing: number
  uUnit: string
  vUnit: string
}

export interface CurrentFieldManifest {
  version: number
  source: string
  provider: string
  license: string
  time: string
  latest: string
  times?: string[]
  frames?: Record<string, string>
  frame: string
  level: CurrentFieldLevel
  note?: string
}

export interface CurrentFieldFrame {
  manifest: CurrentFieldManifest
  time: string
  u: Int16Array
  v: Int16Array
}

export interface CurrentFieldSource {
  loadManifest(): Promise<CurrentFieldManifest>
  loadFrame(manifest?: CurrentFieldManifest, time?: string): Promise<CurrentFieldFrame>
}

const envBase = (import.meta.env.VITE_CURRENTS_BASE as string | undefined)?.trim()
const basePath = (import.meta.env.BASE_URL as string | undefined) || '/'
export const currentFieldBase = envBase || `${basePath}current-field/`

function withSlash(base: string): string {
  return base.endsWith('/') ? base : `${base}/`
}

export function createHttpCurrentFieldSource(base: string): CurrentFieldSource {
  const origin = typeof window !== 'undefined' ? window.location.href : 'http://localhost/'
  const baseUrl = new URL(withSlash(base), origin).href
  const manifestUrl = new URL('manifest.json', baseUrl)
  let manifestPromise: Promise<CurrentFieldManifest> | null = null
  return {
    async loadManifest() {
      if (!manifestPromise) {
        manifestPromise = fetch(manifestUrl.href, { cache: 'no-cache' }).then(async (response) => {
          if (!response.ok) throw new Error(`current-field manifest ${response.status}`)
          return (await response.json()) as CurrentFieldManifest
        })
      }
      return manifestPromise
    },
    async loadFrame(manifest, time) {
      const current = manifest ?? (await this.loadManifest())
      const targetTime = time ?? current.time
      const frameName = current.frames?.[targetTime] ?? current.frame
      const frameUrl = new URL(frameName, manifestUrl)
      const response = await fetch(frameUrl.href)
      if (!response.ok) throw new Error(`current-field binary ${response.status}`)
      const buffer = await response.arrayBuffer()
      const all = new Int16Array(buffer)
      const cells = current.level.nx * current.level.ny
      if (all.length !== cells * 2) {
        throw new Error(`current-field size ${all.length}, expected ${cells * 2}`)
      }
      return {
        manifest: current,
        time: targetTime,
        u: all.subarray(0, cells),
        v: all.subarray(cells, cells * 2),
      }
    },
  }
}

export const currentFieldSource = createHttpCurrentFieldSource(currentFieldBase)

export async function loadCurrentField(time?: string): Promise<CurrentFieldFrame> {
  const manifest = await currentFieldSource.loadManifest()
  return currentFieldSource.loadFrame(manifest, time)
}

export interface CurrentSample {
  u: number
  v: number
  speed: number
}

function readCell(frame: CurrentFieldFrame, row: number, col: number): [number, number] | null {
  const { nx, missing, scale, offset } = frame.manifest.level
  const index = row * nx + col
  const uRaw = frame.u[index]
  const vRaw = frame.v[index]
  if (uRaw === missing || vRaw === missing) return null
  return [uRaw * scale + offset, vRaw * scale + offset]
}

export function sampleCurrentField(
  frame: CurrentFieldFrame,
  lon: number,
  lat: number,
): CurrentSample | null {
  const level = frame.manifest.level
  const [west, south, east, north] = level.bbox
  if (lat < south || lat > north) return null
  const nx = level.nx
  const ny = level.ny
  const x = Math.min(nx - 1.001, Math.max(0, (normalizeLon(lon) - west) / level.dlon))
  const y = Math.min(ny - 1.001, Math.max(0, (lat - level.lat0) / level.dlat))
  void east
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = x - x0
  const ty = y - y0
  const x1 = Math.min(nx - 1, x0 + 1)
  const y1 = Math.min(ny - 1, y0 + 1)
  const a = readCell(frame, y0, x0)
  const b = readCell(frame, y0, x1)
  const c = readCell(frame, y1, x0)
  const d = readCell(frame, y1, x1)
  if (!a || !b || !c || !d) return null
  const u0 = a[0] * (1 - tx) + b[0] * tx
  const u1 = c[0] * (1 - tx) + d[0] * tx
  const v0 = a[1] * (1 - tx) + b[1] * tx
  const v1 = c[1] * (1 - tx) + d[1] * tx
  const u = u0 * (1 - ty) + u1 * ty
  const v = v0 * (1 - ty) + v1 * ty
  return { u, v, speed: Math.hypot(u, v) }
}

export function speedColor(speed: number): string {
  if (speed < 0.1) return '#4f9fc7'
  if (speed < 0.3) return '#64d3c0'
  if (speed < 0.6) return '#ffd166'
  if (speed < 1) return '#ff9a5c'
  return '#ff5c5c'
}

export function currentFieldFeature(
  frame: CurrentFieldFrame,
  lon: number,
  lat: number,
  sample: CurrentSample,
): MapFeature {
  const direction = ((Math.atan2(sample.u, sample.v) * 180) / Math.PI + 360) % 360
  return {
    id: `current-field-${frame.time}-${lon.toFixed(1)}-${lat.toFixed(1)}`,
    lonLat: { lon, lat },
    details: {
      title: `表层流 ${sample.speed.toFixed(2)} m/s`,
      kind: 'knowledge',
      rows: [
        { label: '流速', value: `${sample.speed.toFixed(2)} m/s` },
        { label: '流向', value: `${direction.toFixed(0)}°（去向）` },
        { label: '数据时间', value: frame.time.replace('T', ' ').replace(':00Z', 'Z') },
        { label: '来源', value: 'HYCOM ESPC-D-V02' },
      ],
      note: 'HYCOM 模型分析/预报，不是实测观测；方向为流向。',
    },
  }
}

interface FieldLayerOptions {
  source?: CurrentFieldSource
}

function tangentBasis(lon: number, lat: number) {
  const lonRad = (lon * Math.PI) / 180
  const latRad = (lat * Math.PI) / 180
  const normal = new THREE.Vector3(
    -Math.cos(lonRad) * Math.cos(latRad),
    Math.sin(latRad),
    Math.sin(lonRad) * Math.cos(latRad),
  )
  const east = new THREE.Vector3(-Math.sin(lonRad), 0, -Math.cos(lonRad))
  const north = new THREE.Vector3().crossVectors(normal, east).normalize()
  return { normal, east, north }
}

export function createCurrentFieldLayer(options: FieldLayerOptions = {}): LayerPlugin {
  const source = options.source ?? currentFieldSource
  return {
    id: 'current-field',
    title: 'HYCOM 流场',
    group: '海洋',
    source: 'HYCOM ESPC-D-V02 全球 1/12° 表层流场，降采样至 0.48°',
    license: 'NOAA HYCOM / NRL, public domain',
    updated: '2026-12-14 12Z',
    color: '#64d3c0',
    count: 1,
    defaultVisible: false,
    create() {
      const group = new THREE.Group()
      let manifest: CurrentFieldManifest | null = null
      let times: string[] = []
      let currentTime = ''
      let loaded = false
      let loading: Promise<void> | null = null
      const frameCache = new Map<string, CurrentFieldFrame>()
      let shaft: THREE.LineSegments | null = null
      let shaftGeometry: THREE.BufferGeometry | null = null
      let shaftMaterial: THREE.LineBasicMaterial | null = null
      let heads: THREE.InstancedMesh | null = null
      let headGeometry: THREE.ConeGeometry | null = null
      let headMaterial: THREE.MeshBasicMaterial | null = null
      let pickPoints: THREE.Points | null = null
      let pickGeometry: THREE.BufferGeometry | null = null
      let pickMaterial: THREE.PointsMaterial | null = null
      let instance: LayerInstance

      const clearArrows = (): void => {
        if (shaft) {
          group.remove(shaft)
          shaftGeometry?.dispose()
          shaftMaterial?.dispose()
          shaft = null
          shaftGeometry = null
          shaftMaterial = null
        }
        if (heads) {
          group.remove(heads)
          headGeometry?.dispose()
          headMaterial?.dispose()
          heads = null
          headGeometry = null
          headMaterial = null
        }
        if (pickPoints) {
          group.remove(pickPoints)
          pickGeometry?.dispose()
          pickMaterial?.dispose()
          pickPoints = null
          pickGeometry = null
          pickMaterial = null
        }
      }

      const build = (frame: CurrentFieldFrame): void => {
        clearArrows()
        const positions: number[] = []
        const colors: number[] = []
        const matrices: THREE.Matrix4[] = []
        const arrowColors: string[] = []
        const pickPositions: number[] = []
        const pickFeatures: MapFeature[] = []
        const up = new THREE.Vector3(0, 1, 0)
        const matrix = new THREE.Matrix4()
        const scale = new THREE.Vector3(1, 1, 1)
        for (let lat = -70; lat <= 80; lat += 10) {
          for (let lon = -180; lon < 180; lon += 10) {
            const sample = sampleCurrentField(frame, lon, lat)
            if (!sample || sample.speed < 0.04) continue
            const { normal, east, north } = tangentBasis(lon, lat)
            const direction = east
              .clone()
              .multiplyScalar(sample.u)
              .add(north.clone().multiplyScalar(sample.v))
            if (direction.lengthSq() < 1e-8) continue
            direction.normalize()
            const origin = normal.clone().multiplyScalar(1.018)
            const length = Math.min(0.055, 0.012 + sample.speed * 0.032)
            const end = origin.clone().addScaledVector(direction, length)
            const color = speedColor(sample.speed)
            const c = new THREE.Color(color)
            positions.push(origin.x, origin.y, origin.z, end.x, end.y, end.z)
            colors.push(c.r, c.g, c.b, c.r, c.g, c.b)
            const quaternion = new THREE.Quaternion().setFromUnitVectors(up, direction)
            matrix.compose(end, quaternion, scale)
            matrices.push(matrix.clone())
            arrowColors.push(color)
            pickPositions.push(origin.x, origin.y, origin.z)
            pickFeatures.push(currentFieldFeature(frame, lon, lat, sample))
          }
        }
        shaftGeometry = new THREE.BufferGeometry()
        shaftGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
        shaftGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
        shaftMaterial = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        })
        shaft = new THREE.LineSegments(shaftGeometry, shaftMaterial)
        shaft.renderOrder = 6
        group.add(shaft)

        headGeometry = new THREE.ConeGeometry(0.0045, 0.014, 5)
        headMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false })
        heads = new THREE.InstancedMesh(headGeometry, headMaterial, matrices.length)
        const color = new THREE.Color()
        matrices.forEach((m, index) => {
          heads!.setMatrixAt(index, m)
          color.set(arrowColors[index])
          heads!.setColorAt(index, color)
        })
        heads.instanceMatrix.needsUpdate = true
        if (heads.instanceColor) heads.instanceColor.needsUpdate = true
        heads.renderOrder = 7
        group.add(heads)
        pickGeometry = new THREE.BufferGeometry()
        pickGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pickPositions, 3))
        pickMaterial = new THREE.PointsMaterial({
          size: 0.03,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
        pickPoints = new THREE.Points(pickGeometry, pickMaterial)
        pickPoints.userData.features = pickFeatures
        pickPoints.renderOrder = 8
        group.add(pickPoints)
        instance.pickables = [pickPoints]
        loaded = true
      }

      const loadFrame = async (time?: string): Promise<void> => {
        if (!manifest) manifest = await source.loadManifest()
        times = manifest.times ?? (manifest.frames ? Object.keys(manifest.frames) : [manifest.time])
        const target = time ?? (currentTime || manifest.time)
        if (!times.includes(target)) throw new Error(`current-field time ${target} not in manifest`)
        currentTime = target
        let frame = frameCache.get(target)
        if (!frame) {
          frame = await source.loadFrame(manifest, target)
          frameCache.set(target, frame)
        }
        build(frame)
      }

      const load = async (): Promise<void> => {
        if (loaded) return
        if (loading) return loading
        loading = loadFrame().finally(() => {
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
        getTimes() {
          return times
        },
        getTime() {
          return currentTime
        },
        setTime(time) {
          return loadFrame(time)
        },
        dispose() {
          clearArrows()
        },
      }
      return instance
    },
  }
}
