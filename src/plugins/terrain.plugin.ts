import * as THREE from 'three'
import { definePlugin } from '../core/plugin'
import type { LayerPlugin } from '../core/types'

const TERRAIN_URL = new URL('../../data/terrain.jpg', import.meta.url).href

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
    float ndl = dot(normalize(vWorldNormal), normalize(uSunDirection));
    float daylight = smoothstep(-0.18, 0.18, ndl);
    vec3 nightColor = texel.rgb * vec3(0.32, 0.42, 0.58);
    vec3 color = mix(nightColor, texel.rgb, daylight);
    gl_FragColor = vec4(color, uOpacity);
    #include <colorspace_fragment>
  }
`

/**
 * ETOPO1 relief as a transparent, sun-aware overlay. The texture is a
 * downsampled 0.25° grid rendered to 2048×1024 by scripts in data/sources.md.
 */
export default definePlugin({
  id: 'layer.terrain',
  name: '地形 / 海深',
  apiVersion: 1,
  order: 15,
  setup({ app }) {
    const sunDirection = app.getSunDirectionVector()
    const layer: LayerPlugin = {
      id: 'terrain',
      title: '地形 / 海深',
      group: '底图',
      source: 'NOAA ETOPO1 (0.25° downsampled)',
      license: 'NOAA / U.S. Government public domain',
      updated: '2026-12',
      defaultVisible: false,
      color: '#4f8f9e',
      create() {
        const group = new THREE.Group()
        let mesh: THREE.Mesh | null = null
        const texture = new THREE.TextureLoader().load(
          TERRAIN_URL,
          () => {
            if (mesh) mesh.visible = true
          },
          undefined,
          () => {
            console.warn('[terrain] failed to load', TERRAIN_URL)
          },
        )
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4

        const material = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: texture },
            uSunDirection: { value: sunDirection },
            uOpacity: { value: 0.62 },
          },
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          transparent: true,
          depthWrite: false,
          side: THREE.FrontSide,
        })
        const geometry = new THREE.SphereGeometry(1.001, 96, 64)
        mesh = new THREE.Mesh(geometry, material)
        mesh.visible = false
        mesh.renderOrder = 4
        group.add(mesh)

        return {
          object: group,
          dispose() {
            group.remove(mesh)
            geometry.dispose()
            texture.dispose()
            material.dispose()
          },
        }
      },
    }
    app.registerLayer(layer)
  },
})
