import * as THREE from 'three'
import { Emitter } from './events'
import {
  LandIndex,
  lonLatToVec3,
  vec3ToLonLat,
  type LandFile,
  type LonLat,
} from './geo'
import type { MapBackend } from './backend'
import { describePlace } from './place'
import { createLandCanvas } from './texture'
import { createPlateHighlightMesh, disposePlateObject } from '../layers/plateOverlay'
import { featureForEntry } from '../knowledge/feature'
import { plateAt } from '../plates/catalog'
import type {
  DetailsModel,
  LayerInstance,
  LayerPlugin,
  MapFeature,
  PointerSample,
  ToolHost,
  ToolPlugin,
} from './types'
import { validateViewpoint, type ViewpointPack } from './viewpoint'

export interface GlobeAppOptions {
  container: HTMLElement
  land: LandFile
}

const ROTATE_SPEED = 0.0055

const SUN_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SUN_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform vec3 uSunDirection;
  uniform float uNight;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldNormal;

  void main() {
    vec4 texel = texture2D(uMap, vUv);
    float ndl = dot(normalize(vWorldNormal), normalize(uSunDirection));
    float daylight = smoothstep(-0.18, 0.18, ndl);
    vec3 nightColor = texel.rgb * vec3(0.55, 0.7, 1.0) * uNight;
    vec3 color = mix(nightColor, texel.rgb, daylight);
    gl_FragColor = vec4(color, texel.a * uOpacity);
    #include <colorspace_fragment>
  }
`

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export class GlobeApp implements MapBackend {
  readonly events = new Emitter()
  readonly land: LandIndex

  private readonly container: HTMLElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly canvas: HTMLCanvasElement
  private readonly scene = new THREE.Scene()
  private readonly camera: THREE.PerspectiveCamera
  private readonly globeGroup = new THREE.Group()
  private readonly overlayGroup = new THREE.Group()
  private readonly selectionMarker: THREE.Group
  private readonly plateHit: THREE.Mesh
  private plateHighlight: THREE.Object3D | null = null
  private readonly sunMarker: THREE.Group
  private readonly sunDirection = new THREE.Vector3(0, 0, 1)
  private readonly sunLocal = new THREE.Vector3(0, 0, 1)
  private readonly frontMesh: THREE.Mesh
  private readonly backMesh: THREE.Mesh
  private readonly sphereGeometry: THREE.SphereGeometry
  private readonly texture: THREE.CanvasTexture
  private readonly starGeometry: THREE.BufferGeometry
  private readonly starMaterial: THREE.PointsMaterial
  private readonly raycaster = new THREE.Raycaster()
  private readonly resizeObserver: ResizeObserver
  private readonly tools = new Map<string, ToolPlugin>()
  private readonly layers = new Map<
    string,
    { plugin: LayerPlugin; instance: LayerInstance; visible: boolean; loading: boolean }
  >()
  private pickables: THREE.Object3D[] = []
  private readonly viewpoints = new Map<string, ViewpointPack>()
  private readonly host: ToolHost
  private readonly pointers = new Map<number, { x: number; y: number }>()

  private activeTool: ToolPlugin | null = null
  private currentViewpoint: ViewpointPack | null = null
  private selection: LonLat | null = null
  private drag = {
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pointerId: -1,
  }
  private pinch: { distance: number; zoom: number } | null = null
  private velocity = { x: 0, y: 0 }
  private targetZoom = 3.25
  private zoomMin = 1.55
  private zoomMax = 5.5
  private userZoomed = false
  private disposed = false
  private frame = 0

  constructor(options: GlobeAppOptions) {
    this.container = options.container
    this.land = new LandIndex(options.land)

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.canvas = this.renderer.domElement
    this.canvas.className = 'globe-canvas'
    this.canvas.style.touchAction = 'none'
    this.canvas.setAttribute('role', 'img')
    this.canvas.setAttribute('aria-label', '透明地壳地球，可拖拽旋转、缩放和查询')
    this.container.append(this.canvas)

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120)
    this.camera.position.set(0, 0, this.targetZoom)
    this.raycaster.params.Line.threshold = 0.012
    this.raycaster.params.Points.threshold = 0.018

    const stars = this.createStars()
    this.starGeometry = stars.geometry
    this.starMaterial = stars.material as THREE.PointsMaterial
    this.scene.add(stars)

    this.globeGroup.add(this.overlayGroup)

    const textureWidth = Math.min(
      4096,
      window.innerWidth >= 900 ? 4096 : 2048,
      this.renderer.capabilities.maxTextureSize,
    )
    const textureCanvas = createLandCanvas(this.land, { width: textureWidth })
    this.texture = new THREE.CanvasTexture(textureCanvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy())

    this.sphereGeometry = new THREE.SphereGeometry(1, 128, 80)
    const sunUniforms = {
      uMap: { value: this.texture },
      uSunDirection: { value: this.sunDirection },
      uNight: { value: 0.26 },
    }
    const backMaterial = new THREE.ShaderMaterial({
      uniforms: { ...sunUniforms, uOpacity: { value: 0.1 } },
      vertexShader: SUN_VERTEX_SHADER,
      fragmentShader: SUN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
    })
    const frontMaterial = new THREE.ShaderMaterial({
      uniforms: { ...sunUniforms, uOpacity: { value: 1 } },
      vertexShader: SUN_VERTEX_SHADER,
      fragmentShader: SUN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      side: THREE.FrontSide,
    })
    this.backMesh = new THREE.Mesh(this.sphereGeometry, backMaterial)
    this.backMesh.renderOrder = -1
    this.frontMesh = new THREE.Mesh(this.sphereGeometry, frontMaterial)
    this.frontMesh.renderOrder = 0
    this.globeGroup.add(this.backMesh, this.frontMesh)

    this.selectionMarker = this.createMarker()
    this.globeGroup.add(this.selectionMarker)
    this.sunMarker = this.createSunMarker()
    this.globeGroup.add(this.sunMarker)
    this.plateHit = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 32),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    )
    this.plateHit.userData.plateHit = true
    this.globeGroup.add(this.plateHit)
    this.pickables.push(this.plateHit)
    this.scene.add(this.globeGroup)

    this.host = {
      pick: (x, y) => this.pick(x, y),
      describePlace: (point) => this.describePlace(point),
      orbit: (dx, dy) => this.orbit(dx, dy),
      zoom: (factor) => this.zoom(factor),
      setSelection: (point) => this.setSelection(point),
      getSelection: () => this.selection,
      showDetails: (details) => this.showDetails(details),
      clearDetails: () => this.clearDetails(),
      addOverlay: (object) => this.overlayGroup.add(object),
      removeOverlay: (object) => this.overlayGroup.remove(object),
      setStatus: (text) => this.setStatus(text),
      requestRender: () => undefined,
    }

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointercancel', this.onPointerUp)
    this.canvas.addEventListener('pointerleave', this.onPointerLeave)
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false })
    this.canvas.addEventListener('dblclick', this.onDoubleClick)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.container)
    this.resize()
    this.frame = requestAnimationFrame(this.animate)
  }

  /* ---------------------------------------------------------------- */
  /* Public API                                                       */
  /* ---------------------------------------------------------------- */

  registerTool(tool: ToolPlugin): void {
    if (this.tools.has(tool.id)) throw new Error(`Tool already registered: ${tool.id}`)
    this.tools.set(tool.id, tool)
    if (!this.activeTool) this.setTool(tool.id)
  }

  listTools(): ToolPlugin[] {
    return [...this.tools.values()]
  }

  getActiveToolId(): string | null {
    return this.activeTool?.id ?? null
  }

  setTool(id: string): void {
    const tool = this.tools.get(id)
    if (!tool) throw new Error(`Unknown tool: ${id}`)
    if (tool === this.activeTool) return
    this.activeTool?.onDeactivate?.(this.host)
    this.activeTool = tool
    tool.onActivate?.(this.host)
    this.canvas.style.cursor = tool.cursor ?? 'default'
    this.events.emit('tool:change', { id: tool.id })
    this.events.emit('status', { text: tool.hint })
  }

  registerLayer(layer: LayerPlugin): void {
    if (this.layers.has(layer.id)) throw new Error(`Layer already registered: ${layer.id}`)
    const instance = layer.create()
    const visible = layer.defaultVisible !== false
    instance.object.visible = visible
    this.globeGroup.add(instance.object)
    this.layers.set(layer.id, { plugin: layer, instance, visible, loading: false })
    this.rebuildPickables()
  }

  private rebuildPickables(): void {
    this.pickables = [this.plateHit]
    for (const layer of this.layers.values()) {
      if (!layer.visible) continue
      if (layer.instance.pickables) this.pickables.push(...layer.instance.pickables)
    }
  }

  listLayers(): Array<{ id: string; title: string; visible: boolean; color?: string; count?: number; group?: string; source?: string; license?: string; updated?: string; loading?: boolean; times?: string[]; time?: string }> {
    return [...this.layers.values()].map(({ plugin, instance, visible, loading }) => ({
      id: plugin.id,
      title: plugin.title,
      visible,
      color: plugin.color,
      count: plugin.count,
      group: plugin.group,
      source: plugin.source,
      license: plugin.license,
      updated: plugin.updated,
      loading,
      times: instance.getTimes?.(),
      time: instance.getTime?.(),
    }))
  }

  setLayerVisible(id: string, visible: boolean): void {
    const layer = this.layers.get(id)
    if (!layer) return
    layer.visible = visible
    layer.instance.object.visible = visible
    const result = layer.instance.setVisible?.(visible)
    this.rebuildPickables()
    if (result && typeof (result as Promise<void>).then === 'function') {
      layer.loading = true
      this.events.emit('layers:change', { id, loading: true })
      void (result as Promise<void>)
        .catch((error) => console.error(`[layer] ${id} failed to load`, error))
        .finally(() => {
          layer.loading = false
          this.rebuildPickables()
          this.events.emit('layers:change', { id, loading: false })
        })
    }
  }

  setLayerTime(id: string, time: string): void {
    const layer = this.layers.get(id)
    if (!layer) return
    const result = layer.instance.setTime?.(time)
    if (result && typeof (result as Promise<void>).then === 'function') {
      layer.loading = true
      this.events.emit('layers:change', { id, loading: true })
      void (result as Promise<void>)
        .catch((error) => console.error(`[layer] ${id} failed to change time`, error))
        .finally(() => {
          layer.loading = false
          this.events.emit('layers:change', { id, loading: false })
        })
    } else {
      this.events.emit('layers:change', { id, loading: false })
    }
  }

  registerViewpoint(pack: ViewpointPack): void {
    const errors = validateViewpoint(pack)
    if (errors.length > 0) throw new Error(`Invalid viewpoint "${pack.id}": ${errors.join('; ')}`)
    this.viewpoints.set(pack.id, pack)
    if (!this.currentViewpoint) this.setViewpoint(pack.id)
  }

  setViewpoint(id: string): void {
    const pack = this.viewpoints.get(id)
    if (!pack) throw new Error(`Unknown viewpoint: ${id}`)
    this.currentViewpoint = pack
    this.events.emit('viewpoint:change', { id })
    this.events.emit('data:change', { reason: `viewpoint:${id}` })
  }

  getViewpoint(): ViewpointPack | null {
    return this.currentViewpoint
  }

  setSelection(point: LonLat | null): void {
    this.selection = point
    if (!point) {
      this.selectionMarker.visible = false
      this.events.emit('selection:change', { point: null })
      return
    }
    const position = lonLatToVec3(point, 1.006)
    const normal = new THREE.Vector3(position.x, position.y, position.z).normalize()
    this.selectionMarker.position.set(position.x, position.y, position.z)
    this.selectionMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
    this.selectionMarker.visible = true
    this.events.emit('selection:change', { point })
  }

  showDetails(details: DetailsModel): void {
    this.events.emit('details:change', { details })
  }

  clearDetails(): void {
    this.events.emit('details:change', { details: null })
  }

  pick(clientX: number, clientY: number): LonLat | null {
    return this.pickAt(clientX, clientY)?.lonLat ?? null
  }

  private pickAt(
    clientX: number,
    clientY: number,
  ): { lonLat: LonLat; feature?: MapFeature } | null {
    const rect = this.canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    this.raycaster.setFromCamera(ndc, this.camera)

    const featureHit =
      this.pickables.length > 0 ? this.raycaster.intersectObjects(this.pickables, false)[0] : undefined
    const sphereHit = this.raycaster.intersectObject(this.frontMesh, false)[0]

    if (featureHit?.object === this.plateHit) {
      const plateLayer = this.layers.get('knowledge.构造板块')
      if (plateLayer?.visible) {
        const local = featureHit.object.worldToLocal(featureHit.point.clone())
        const lonLat = vec3ToLonLat(local)
        const plate = plateAt(lonLat)
        if (plate) return { lonLat, feature: featureForEntry(plate.entry) }
      }
    }

    if (featureHit?.object instanceof THREE.Points) {
      const features = featureHit.object.userData.features as MapFeature[] | undefined
      const index = featureHit.index
      if (index !== undefined && features?.[index]?.lonLat) {
        return { lonLat: features[index].lonLat, feature: features[index] }
      }
    }

    const segmentedFeatures = featureHit?.object.userData
      .featureBySegment as MapFeature[] | undefined
    if (segmentedFeatures) {
      const rawIndex = featureHit?.index
      const featureIndex = rawIndex === undefined ? -1 : Math.floor(rawIndex / 2)
      const feature = segmentedFeatures[featureIndex]
      if (feature?.lonLat) return { lonLat: feature.lonLat, feature }
    }

    if (featureHit && (!sphereHit || featureHit.distance < sphereHit.distance)) {
      const feature = featureHit.object.userData.feature as MapFeature | undefined
      if (feature) {
        const local = featureHit.object.worldToLocal(featureHit.point.clone())
        return { lonLat: feature.lonLat ?? vec3ToLonLat(local), feature }
      }
    }
    if (!sphereHit?.uv) return null
    return {
      lonLat: { lon: sphereHit.uv.x * 360 - 180, lat: sphereHit.uv.y * 180 - 90 },
    }
  }

  /** Project a lon/lat to canvas client coordinates; used by labels and tests. */
  getSunDirectionVector(): THREE.Vector3 {
    return this.sunDirection
  }

  project(point: LonLat): { x: number; y: number; visible: boolean } {
    const local = lonLatToVec3(point, 1.01)
    const world = new THREE.Vector3(local.x, local.y, local.z).applyQuaternion(
      this.globeGroup.quaternion,
    )
    const normal = world.clone().normalize()
    const toCamera = this.camera.position.clone().sub(world).normalize()
    const visible = normal.dot(toCamera) > 0.02
    this.camera.updateMatrixWorld()
    const ndc = world.clone().project(this.camera)
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: rect.left + (ndc.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-ndc.y * 0.5 + 0.5) * rect.height,
      visible,
    }
  }

  describePlace(point: LonLat): DetailsModel {
    return describePlace(point, this.land)
  }

  orbit(dx: number, dy: number): void {
    const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dx * ROTATE_SPEED)
    const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), dy * ROTATE_SPEED)
    this.globeGroup.quaternion.premultiply(yaw).premultiply(pitch)
    this.updateSunDirection()
  }

  /** Place the visible sun at a geographic point and update the day/night terminator. */
  setSunAt(point: LonLat): void {
    const local = lonLatToVec3(point, 1)
    this.sunLocal.set(local.x, local.y, local.z)
    const marker = lonLatToVec3(point, 1.026)
    this.sunMarker.position.set(marker.x, marker.y, marker.z)
    this.sunMarker.visible = true
    this.updateSunDirection()
  }

  /** Centre the globe on a longitude, tilting the north pole toward the camera. */
  setInitialView(lon: number, tiltDeg = 0): void {
    const yaw = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      (-90 - lon) * (Math.PI / 180),
    )
    const pitch = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      tiltDeg * (Math.PI / 180),
    )
    this.globeGroup.quaternion.copy(pitch).multiply(yaw)
    this.updateSunDirection()
  }

  zoom(factor: number): void {
    this.userZoomed = true
    this.targetZoom = clamp(this.targetZoom * factor, this.zoomMin, this.zoomMax)
  }

  highlightPlate(id: string | null): void {
    if (this.plateHighlight) {
      this.globeGroup.remove(this.plateHighlight)
      disposePlateObject(this.plateHighlight)
      this.plateHighlight = null
    }
    if (!id) return
    const mesh = createPlateHighlightMesh(id)
    if (!mesh) return
    this.globeGroup.add(mesh)
    this.plateHighlight = mesh
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.frame)
    this.resizeObserver.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave)
    this.canvas.removeEventListener('wheel', this.onWheel)
    this.canvas.removeEventListener('dblclick', this.onDoubleClick)
    this.activeTool?.onDeactivate?.(this.host)
    this.activeTool = null
    if (this.plateHighlight) {
      this.globeGroup.remove(this.plateHighlight)
      disposePlateObject(this.plateHighlight)
      this.plateHighlight = null
    }
    for (const layer of this.layers.values()) {
      this.globeGroup.remove(layer.instance.object)
      layer.instance.dispose?.()
    }
    this.layers.clear()
    this.pickables = []
    this.tools.clear()
    this.viewpoints.clear()
    this.events.clear()
    this.sphereGeometry.dispose()
    this.plateHit.geometry.dispose()
    ;(this.plateHit.material as THREE.Material).dispose()
    this.texture.dispose()
    this.starGeometry.dispose()
    this.starMaterial.dispose()
    ;(this.backMesh.material as THREE.Material).dispose()
    ;(this.frontMesh.material as THREE.Material).dispose()
    for (const marker of [this.selectionMarker, this.sunMarker]) {
      marker.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined
        const disposeMaterial = (item: THREE.Material): void => {
          const map = (item as THREE.MeshBasicMaterial).map
          if (map) map.dispose()
          item.dispose()
        }
        if (Array.isArray(material)) material.forEach(disposeMaterial)
        else if (material) disposeMaterial(material)
      })
    }
    this.renderer.dispose()
    this.canvas.remove()
  }

  /* ---------------------------------------------------------------- */
  /* Internals                                                        */
  /* ---------------------------------------------------------------- */

  private setStatus(text: string): void {
    this.events.emit('status', { text })
  }

  private createStars(): THREE.Points {
    const count = 1600
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      const radius = 18 + Math.random() * 14
      const theta = Math.random() * Math.PI * 2
      const z = Math.random() * 2 - 1
      const ring = Math.sqrt(1 - z * z)
      positions[i * 3] = radius * ring * Math.cos(theta)
      positions[i * 3 + 1] = radius * z
      positions[i * 3 + 2] = radius * ring * Math.sin(theta)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.PointsMaterial({
      color: 0xcfe6ff,
      size: 1.3,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    })
    const points = new THREE.Points(geometry, material)
    points.renderOrder = -10
    return points
  }

  private createSunMarker(): THREE.Group {
    const group = new THREE.Group()
    const coreGeometry = new THREE.SphereGeometry(0.018, 16, 16)
    const coreMaterial = new THREE.MeshBasicMaterial({ color: 0xffd96a, depthWrite: false })
    const core = new THREE.Mesh(coreGeometry, coreMaterial)
    core.renderOrder = 10

    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const context = canvas.getContext('2d')
    if (context) {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
      gradient.addColorStop(0, 'rgba(255, 240, 190, 0.95)')
      gradient.addColorStop(0.3, 'rgba(255, 214, 110, 0.55)')
      gradient.addColorStop(1, 'rgba(255, 200, 70, 0)')
      context.fillStyle = gradient
      context.fillRect(0, 0, 64, 64)
    }
    const glowTexture = new THREE.CanvasTexture(canvas)
    glowTexture.colorSpace = THREE.SRGBColorSpace
    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xffd96a,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.95,
    })
    const glow = new THREE.Sprite(glowMaterial)
    glow.scale.set(0.16, 0.16, 1)
    glow.renderOrder = 9

    group.add(glow, core)
    group.visible = false
    return group
  }

  private updateSunDirection(): void {
    this.sunDirection.copy(this.sunLocal).applyQuaternion(this.globeGroup.quaternion).normalize()
  }

  private createMarker(): THREE.Group {
    const group = new THREE.Group()
    const ringGeometry = new THREE.RingGeometry(0.016, 0.024, 48)
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xffc96b,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const ring = new THREE.Mesh(ringGeometry, ringMaterial)
    ring.renderOrder = 9

    const dotGeometry = new THREE.CircleGeometry(0.006, 20)
    const dotMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff0c4,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    const dot = new THREE.Mesh(dotGeometry, dotMaterial)
    dot.renderOrder = 9

    group.add(ring, dot)
    group.visible = false
    return group
  }

  private resize(): void {
    const rect = this.container.getBoundingClientRect()
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    this.renderer.setSize(width, height, false)
    const aspect = width / height
    this.camera.aspect = aspect
    this.camera.updateProjectionMatrix()

    const fit = this.fitDistance(aspect)
    this.zoomMin = fit * 0.62
    this.zoomMax = fit * 1.75
    if (!this.userZoomed) {
      this.targetZoom = fit
      this.camera.position.z = fit
    } else {
      this.targetZoom = clamp(this.targetZoom, this.zoomMin, this.zoomMax)
    }
  }

  /** Camera distance at which the globe fills ~80% of the narrower view. */
  private fitDistance(aspect: number): number {
    const vFov = this.camera.fov * (Math.PI / 180)
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const limiting = Math.min(vFov, hFov)
    return 1 / Math.sin(limiting * 0.4)
  }

  private animate = (): void => {
    if (this.disposed) return
    const z = this.camera.position.z
    if (Math.abs(z - this.targetZoom) > 0.001) {
      this.camera.position.z = z + (this.targetZoom - z) * 0.2
    }
    if (Math.abs(this.velocity.x) > 0.02 || Math.abs(this.velocity.y) > 0.02) {
      this.orbit(this.velocity.x, this.velocity.y)
      this.velocity.x *= 0.9
      this.velocity.y *= 0.9
    } else {
      this.velocity.x = 0
      this.velocity.y = 0
    }
    this.renderer.render(this.scene, this.camera)
    this.frame = requestAnimationFrame(this.animate)
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    this.canvas.setPointerCapture?.(event.pointerId)
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      this.pinch = {
        distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        zoom: this.targetZoom,
      }
      this.drag.active = false
      this.velocity = { x: 0, y: 0 }
      return
    }
    if (this.pointers.size === 1) {
      this.drag = {
        active: true,
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        pointerId: event.pointerId,
      }
      this.velocity = { x: 0, y: 0 }
    }
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const tracked = this.pointers.get(event.pointerId)
    if (tracked) {
      tracked.x = event.clientX
      tracked.y = event.clientY
    }

    if (this.pointers.size === 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()]
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
      this.userZoomed = true
      this.targetZoom = clamp(
        this.pinch.zoom * (this.pinch.distance / distance),
        this.zoomMin,
        this.zoomMax,
      )
      return
    }

    if (this.pointers.size === 1 && this.drag.active) {
      const dx = event.clientX - this.drag.lastX
      const dy = event.clientY - this.drag.lastY
      if (Math.hypot(event.clientX - this.drag.startX, event.clientY - this.drag.startY) > 4) {
        this.drag.moved = true
      }
      this.orbit(dx, dy)
      this.velocity = { x: dx * 0.6, y: dy * 0.6 }
      this.drag.lastX = event.clientX
      this.drag.lastY = event.clientY
      return
    }

    const hit = this.pickAt(event.clientX, event.clientY)
    this.events.emit('hover', { point: hit?.lonLat ?? null, feature: hit?.feature })
  }

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinch = null
    if (!this.drag.active || this.drag.pointerId !== event.pointerId) return
    const clicked = !this.drag.moved
    this.drag.active = false
    if (!clicked) return
    const hit = this.pickAt(event.clientX, event.clientY)
    const sample: PointerSample = {
      x: event.clientX,
      y: event.clientY,
      lonLat: hit?.lonLat ?? null,
      feature: hit?.feature,
    }
    this.activeTool?.onPointerUp?.(sample, this.host)
  }

  private readonly onPointerLeave = (): void => {
    this.events.emit('hover', { point: null })
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    this.zoom(Math.exp(event.deltaY * 0.0012))
  }

  private readonly onDoubleClick = (): void => {
    this.zoom(0.7)
  }
}
