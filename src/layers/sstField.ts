import * as THREE from 'three'
import { normalizeLon } from '../core/geo'
import type { LayerInstance, LayerPlugin } from '../core/types'

export interface SstLevel {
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
  unit: string
}

export interface SstManifest {
  version: number
  source: string
  provider: string
  license: string
  time: string
  latest: string
  times?: string[]
  frames?: Record<string, string>
  frame: string
  level: SstLevel
  note?: string
}

export interface SstFrame {
  manifest: SstManifest
  time: string
  sst: Int16Array
}

export interface SstSource {
  loadManifest(): Promise<SstManifest>
  loadFrame(manifest?: SstManifest, time?: string): Promise<SstFrame>
}

const envBase = (import.meta.env.VITE_SST_BASE as string | undefined)?.trim()
const basePath = (import.meta.env.BASE_URL as string | undefined) || '/'
export const sstFieldBase = envBase || `${basePath}sst-field/`

function withSlash(base: string): string {
  return base.endsWith('/') ? base : `${base}/`
}

export function createHttpSstSource(base: string): SstSource {
  const origin = typeof window !== 'undefined' ? window.location.href : 'http://localhost/'
  const baseUrl = new URL(withSlash(base), origin).href
  const manifestUrl = new URL('manifest.json', baseUrl)
  let manifestPromise: Promise<SstManifest> | null = null
  return {
    async loadManifest() {
      if (!manifestPromise) {
        manifestPromise = fetch(manifestUrl.href, { cache: 'no-cache' }).then(async (response) => {
          if (!response.ok) throw new Error(`sst manifest ${response.status}`)
          return (await response.json()) as SstManifest
        })
      }
      return manifestPromise
    },
    async loadFrame(manifest, time) {
      const current = manifest ?? (await this.loadManifest())
      const targetTime = time ?? current.time
      const frameName = current.frames?.[targetTime] ?? current.frame
      const response = await fetch(new URL(frameName, manifestUrl).href)
      if (!response.ok) throw new Error(`sst binary ${response.status}`)
      const cells = current.level.nx * current.level.ny
      const buffer = await response.arrayBuffer()
      const sst = new Int16Array(buffer)
      if (sst.length !== cells) throw new Error(`sst size ${sst.length}, expected ${cells}`)
      return { manifest: current, time: targetTime, sst }
    },
  }
}

export const sstSource = createHttpSstSource(sstFieldBase)

export async function loadSstField(time?: string): Promise<SstFrame> {
  const manifest = await sstSource.loadManifest()
  return sstSource.loadFrame(manifest, time)
}

export function sampleSst(frame: SstFrame, lon: number, lat: number): number | null {
  const { nx, ny, lon0, lat0, dlon, dlat, missing, scale, offset } = frame.manifest.level
  const x = Math.min(nx - 1.001, Math.max(0, (normalizeLon(lon) - lon0) / dlon))
  const y = Math.min(ny - 1.001, Math.max(0, (lat - lat0) / dlat))
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const tx = x - x0
  const ty = y - y0
  const x1 = Math.min(nx - 1, x0 + 1)
  const y1 = Math.min(ny - 1, y0 + 1)
  const values = [
    frame.sst[y0 * nx + x0],
    frame.sst[y0 * nx + x1],
    frame.sst[y1 * nx + x0],
    frame.sst[y1 * nx + x1],
  ]
  if (values.some((value) => value === missing)) return null
  const top = values[0] * (1 - tx) + values[1] * tx
  const bottom = values[2] * (1 - tx) + values[3] * tx
  return (top * (1 - ty) + bottom * ty) * scale + offset
}

export function sstColor(temp: number): [number, number, number] {
  const stops: Array<[number, [number, number, number]]> = [
    [-2, [45, 32, 110]],
    [2, [42, 87, 160]],
    [8, [51, 143, 190]],
    [14, [71, 190, 165]],
    [20, [184, 205, 90]],
    [25, [244, 166, 73]],
    [28, [228, 94, 66]],
    [32, [166, 35, 62]],
  ]
  if (temp <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i += 1) {
    const [t1, c1] = stops[i]
    const [t0, c0] = stops[i - 1]
    if (temp <= t1) {
      const k = (temp - t0) / (t1 - t0)
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * k),
        Math.round(c0[1] + (c1[1] - c0[1]) * k),
        Math.round(c0[2] + (c1[2] - c0[2]) * k),
      ]
    }
  }
  return stops[stops.length - 1][1]
}

export function buildSstCanvas(frame: SstFrame): HTMLCanvasElement {
  const { nx, ny, missing } = frame.manifest.level
  const canvas = document.createElement('canvas')
  canvas.width = nx
  canvas.height = ny
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const image = ctx.createImageData(nx, ny)
  for (let y = 0; y < ny; y += 1) {
    for (let x = 0; x < nx; x += 1) {
      const value = frame.sst[y * nx + x]
      const dst = ((ny - 1 - y) * nx + x) * 4
      if (value === missing) {
        image.data[dst + 3] = 0
        continue
      }
      const temp = value * frame.manifest.level.scale + frame.manifest.level.offset
      const [r, g, b] = sstColor(temp)
      image.data[dst] = r
      image.data[dst + 1] = g
      image.data[dst + 2] = b
      image.data[dst + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

const VERTEX = `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const FRAGMENT = `
  uniform sampler2D uMap;
  uniform vec3 uSunDirection;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  void main() {
    vec4 texel = texture2D(uMap, vUv);
    if (texel.a < 0.05) discard;
    float ndl = dot(normalize(vWorldNormal), normalize(uSunDirection));
    float daylight = smoothstep(-0.18, 0.18, ndl);
    vec3 color = mix(texel.rgb * vec3(0.45, 0.55, 0.7), texel.rgb, daylight);
    gl_FragColor = vec4(color, texel.a * uOpacity);
    #include <colorspace_fragment>
  }
`

interface SstLayerOptions {
  source?: SstSource
  sunDirection: THREE.Vector3
}

export function createSstLayer(options: SstLayerOptions): LayerPlugin {
  const source = options.source ?? sstSource
  return {
    id: 'sst-field',
    title: '海表温度（SST）',
    group: '海洋',
    source: 'NOAA OISST v2.1 daily 0.25° AVHRR-only, downsampled to 0.5°',
    license: 'NOAA / NCEI, public domain',
    updated: '2026-12-14 12Z',
    color: '#e48f4c',
    count: 1,
    defaultVisible: false,
    create() {
      const group = new THREE.Group()
      let manifest: SstManifest | null = null
      let times: string[] = []
      let currentTime = ''
      let loaded = false
      let loading: Promise<void> | null = null
      const cache = new Map<string, SstFrame>()
      let texture: THREE.CanvasTexture | null = null
      let material: THREE.ShaderMaterial | null = null
      let geometry: THREE.SphereGeometry | null = null
      let mesh: THREE.Mesh | null = null
      let instance: LayerInstance

      const build = (frame: SstFrame): void => {
        const canvas = buildSstCanvas(frame)
        const nextTexture = new THREE.CanvasTexture(canvas)
        nextTexture.colorSpace = THREE.SRGBColorSpace
        if (!mesh) {
          geometry = new THREE.SphereGeometry(1.002, 96, 64)
          material = new THREE.ShaderMaterial({
            uniforms: {
              uMap: { value: nextTexture },
              uSunDirection: { value: options.sunDirection },
              uOpacity: { value: 0.6 },
            },
            vertexShader: VERTEX,
            fragmentShader: FRAGMENT,
            transparent: true,
            depthWrite: false,
            side: THREE.FrontSide,
          })
          mesh = new THREE.Mesh(geometry, material)
          mesh.renderOrder = 3
          group.add(mesh)
        } else if (material) {
          material.uniforms.uMap.value = nextTexture
        }
        texture?.dispose()
        texture = nextTexture
      }

      const loadFrame = async (time?: string): Promise<void> => {
        if (!manifest) manifest = await source.loadManifest()
        times = manifest.times ?? (manifest.frames ? Object.keys(manifest.frames) : [manifest.time])
        const target = time ?? (currentTime || manifest.time)
        if (!times.includes(target)) throw new Error(`sst time ${target} not in manifest`)
        currentTime = target
        let frame = cache.get(target)
        if (!frame) {
          frame = await source.loadFrame(manifest, target)
          cache.set(target, frame)
        }
        build(frame)
        loaded = true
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
          if (mesh) group.remove(mesh)
          geometry?.dispose()
          material?.dispose()
          texture?.dispose()
        },
      }
      return instance
    },
  }
}
