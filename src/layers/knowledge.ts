import * as THREE from 'three'
import { formatLat, formatLon, lonLatToVec3 } from '../core/geo'
import type { LayerPlugin, MapFeature } from '../core/types'
import type { KnowledgeEntry, KnowledgeGeometry, Position } from '../knowledge/types'

const DOT_RADIUS = 0.012
const HIT_RADIUS = 0.026
const LINE_RADIUS = 1.012
const FILL_RADIUS = 1.015
const OUTLINE_RADIUS = 1.016
const MAX_EDGE_STEP_DEG = 2

function geometryLabel(geometry: KnowledgeGeometry): string {
  return geometry.type === 'LineString' || geometry.type === 'MultiLineString' ? '线' : '面'
}

function featureFor(entry: KnowledgeEntry): MapFeature {
  const rows = [{ label: '分类', value: entry.categoryPath.join(' / ') }]
  if (entry.location) {
    rows.push({ label: '纬度', value: formatLat(entry.location.lat) })
    rows.push({ label: '经度', value: formatLon(entry.location.lon) })
  }
  if (entry.geometry) rows.push({ label: '几何', value: geometryLabel(entry.geometry) })

  return {
    id: entry.id,
    lonLat: entry.location,
    details: {
      title: entry.name,
      kind: 'knowledge',
      rows,
      note: `${entry.summary}\n来源：${entry.source}`,
    },
  }
}

/** Interpolate one lon/lat edge; the end point is excluded. */
function densifyEdge(
  start: Position,
  end: Position,
  out: Array<[number, number]>,
): void {
  const steps = Math.max(
    1,
    Math.ceil(
      Math.max(Math.abs(end[0] - start[0]), Math.abs(end[1] - start[1])) / MAX_EDGE_STEP_DEG,
    ),
  )
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps
    out.push([start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t])
  }
}

function densifyRing(ring: Position[]): Array<[number, number]> {
  const points = ring.slice()
  if (
    points.length > 1 &&
    points[0][0] === points[points.length - 1][0] &&
    points[0][1] === points[points.length - 1][1]
  ) {
    points.pop()
  }
  const out: Array<[number, number]> = []
  for (let i = 0; i < points.length; i += 1) {
    densifyEdge(points[i], points[(i + 1) % points.length], out)
  }
  return out
}

/** Great-circle samples so long line segments do not cut through the globe. */
function lineVectors(points: Position[]): THREE.Vector3[] {
  const out: THREE.Vector3[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]
    const b = points[i + 1]
    const va = lonLatToVec3({ lon: a[0], lat: a[1] })
    const vb = lonLatToVec3({ lon: b[0], lat: b[1] })
    const v1 = new THREE.Vector3(va.x, va.y, va.z)
    const v2 = new THREE.Vector3(vb.x, vb.y, vb.z)
    const angle = v1.angleTo(v2)
    const steps = Math.max(1, Math.ceil((angle / Math.PI) * 180 / MAX_EDGE_STEP_DEG))
    const sin = Math.sin(angle)
    for (let s = 0; s <= steps; s += 1) {
      if (i > 0 && s === 0) continue
      const t = s / steps
      let vector: THREE.Vector3
      if (sin < 1e-6) {
        vector = v1.clone()
      } else {
        vector = v1
          .clone()
          .multiplyScalar(Math.sin((1 - t) * angle) / sin)
          .add(v2.clone().multiplyScalar(Math.sin(t * angle) / sin))
      }
      vector.normalize().multiplyScalar(LINE_RADIUS)
      out.push(vector)
    }
  }
  return out
}

function addLine(
  group: THREE.Group,
  pickables: THREE.Object3D[],
  points: Position[],
  color: string,
  feature: MapFeature,
): void {
  const geometry = new THREE.BufferGeometry().setFromPoints(lineVectors(points))
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  })
  const line = new THREE.Line(geometry, material)
  line.renderOrder = 7
  line.userData.feature = feature
  group.add(line)
  pickables.push(line)
}

/**
 * Split each triangle and project midpoints back to the fill radius. Without
 * this, large polygons sag below the sphere and both look wrong and fail to
 * pick because the sphere is closer along the ray.
 */
function subdivideTriangles(
  sourcePositions: Float32Array,
  sourceIndices: ArrayLike<number> | null,
  levels: number,
): { positions: Float32Array; indices: number[] } {
  let positions = Array.from(sourcePositions)
  let indices = sourceIndices
    ? Array.from(sourceIndices)
    : Array.from({ length: positions.length / 3 }, (_, index) => index)

  for (let level = 0; level < levels; level += 1) {
    const nextPositions = positions.slice()
    const nextIndices: number[] = []

    const midpoint = (a: number, b: number): number => {
      const x = (positions[a * 3] + positions[b * 3]) / 2
      const y = (positions[a * 3 + 1] + positions[b * 3 + 1]) / 2
      const z = (positions[a * 3 + 2] + positions[b * 3 + 2]) / 2
      const length = Math.hypot(x, y, z) || 1
      const scale = FILL_RADIUS / length
      const index = nextPositions.length / 3
      nextPositions.push(x * scale, y * scale, z * scale)
      return index
    }

    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i]
      const b = indices[i + 1]
      const c = indices[i + 2]
      const ab = midpoint(a, b)
      const bc = midpoint(b, c)
      const ca = midpoint(c, a)
      nextIndices.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
    }

    positions = nextPositions
    indices = nextIndices
  }

  return { positions: new Float32Array(positions), indices }
}

function addPolygon(
  group: THREE.Group,
  pickables: THREE.Object3D[],
  rings: Position[][],
  color: string,
  feature: MapFeature,
): void {
  const densified = rings.map(densifyRing)
  if (densified.length === 0) return

  const toVec2 = (points: Array<[number, number]>): THREE.Vector2[] =>
    points.map(([lon, lat]) => new THREE.Vector2(lon, lat))

  const shape = new THREE.Shape(toVec2(densified[0]))
  for (let i = 1; i < densified.length; i += 1) {
    shape.holes.push(new THREE.Path(toVec2(densified[i])))
  }

  const source = new THREE.ShapeGeometry(shape)
  const positions = source.getAttribute('position')
  const mapped = new Float32Array(positions.count * 3)
  for (let i = 0; i < positions.count; i += 1) {
    const vector = lonLatToVec3(
      { lon: positions.getX(i), lat: positions.getY(i) },
      FILL_RADIUS,
    )
    mapped[i * 3] = vector.x
    mapped[i * 3 + 1] = vector.y
    mapped[i * 3 + 2] = vector.z
  }
  const subdivided = subdivideTriangles(mapped, source.index ? source.index.array : null, 2)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(subdivided.positions, 3))
  geometry.setIndex(subdivided.indices)
  source.dispose()

  const material = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const fill = new THREE.Mesh(geometry, material)
  fill.renderOrder = 6
  fill.userData.feature = feature
  group.add(fill)
  pickables.push(fill)

  for (const ring of densified) {
    const outlineGeometry = new THREE.BufferGeometry().setFromPoints(
      ring.map(([lon, lat]) => {
        const vector = lonLatToVec3({ lon, lat }, OUTLINE_RADIUS)
        return new THREE.Vector3(vector.x, vector.y, vector.z)
      }),
    )
    const outlineMaterial = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
    const outline = new THREE.LineLoop(outlineGeometry, outlineMaterial)
    outline.renderOrder = 7
    group.add(outline)
  }
}

function addPoint(
  group: THREE.Group,
  pickables: THREE.Object3D[],
  entry: KnowledgeEntry,
  color: string,
  feature: MapFeature,
): void {
  if (!entry.location) return
  const vector = lonLatToVec3(entry.location, LINE_RADIUS)
  const position = new THREE.Vector3(vector.x, vector.y, vector.z)

  const dotGeometry = new THREE.SphereGeometry(DOT_RADIUS, 12, 12)
  const dotMaterial = new THREE.MeshBasicMaterial({ color })
  const dot = new THREE.Mesh(dotGeometry, dotMaterial)
  dot.position.copy(position)
  dot.renderOrder = 8
  group.add(dot)

  const haloGeometry = new THREE.SphereGeometry(DOT_RADIUS * 2.2, 12, 12)
  const haloMaterial = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const halo = new THREE.Mesh(haloGeometry, haloMaterial)
  halo.position.copy(position)
  halo.renderOrder = 7
  group.add(halo)

  const hitGeometry = new THREE.SphereGeometry(HIT_RADIUS, 8, 8)
  const hitMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  })
  const hit = new THREE.Mesh(hitGeometry, hitMaterial)
  hit.position.copy(position)
  hit.userData.feature = feature
  hit.renderOrder = 8
  group.add(hit)
  pickables.push(hit)
}

/**
 * One category can mix points, lines and polygons. Geometry is rendered at a
 * slightly larger radius so fills stay above the sphere; pickables let the
 * host turn a click into the entry's details.
 */
export function createKnowledgeLayer(
  category: string,
  entries: KnowledgeEntry[],
  color: string,
): LayerPlugin {
  return {
    id: `knowledge.${category}`,
    title: category,
    color,
    defaultVisible: false,
    create() {
      const group = new THREE.Group()
      const pickables: THREE.Object3D[] = []

      for (const entry of entries) {
        const feature = featureFor(entry)
        if (entry.location) addPoint(group, pickables, entry, color, feature)
        if (entry.geometry) {
          const geometry = entry.geometry
          switch (geometry.type) {
            case 'LineString':
              addLine(group, pickables, geometry.coordinates, color, feature)
              break
            case 'MultiLineString':
              geometry.coordinates.forEach((line) =>
                addLine(group, pickables, line, color, feature),
              )
              break
            case 'Polygon':
              addPolygon(group, pickables, geometry.coordinates, color, feature)
              break
            case 'MultiPolygon':
              geometry.coordinates.forEach((polygon) =>
                addPolygon(group, pickables, polygon, color, feature),
              )
              break
          }
        }
      }

      return {
        object: group,
        pickables,
        dispose() {
          group.traverse((object) => {
            const mesh = object as THREE.Mesh
            if (mesh.geometry) mesh.geometry.dispose()
            const material = mesh.material
            if (Array.isArray(material)) material.forEach((item) => item.dispose())
            else if (material) material.dispose()
          })
        },
      }
    },
  }
}
