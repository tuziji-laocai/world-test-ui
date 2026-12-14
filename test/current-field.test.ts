// @ts-expect-error node builtins are available in the Vitest runtime
import { readFileSync } from 'node:fs'
// @ts-expect-error node builtins are available in the Vitest runtime
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import manifestJson from '../public/current-field/manifest.json'
import { sampleCurrentField, type CurrentFieldManifest } from '../src/layers/currentField'

const manifest = manifestJson as unknown as CurrentFieldManifest
const binPath = fileURLToPath(new URL('../public/current-field/hycom-2026-12-14.bin', import.meta.url))
const buffer = readFileSync(binPath)
const cells = manifest.level.nx * manifest.level.ny
const all = new Int16Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 2)
const frame = { manifest, time: manifest.time, u: all.subarray(0, cells), v: all.subarray(cells, cells * 2) }

describe('HYCOM current field', () => {
  it('ships a global quantised U/V field', () => {
    expect(buffer.byteLength).toBe(cells * 4)
    expect(manifest.level.nx).toBe(750)
    expect(manifest.level.ny).toBe(355)
    expect(manifest.time).toMatch(/^2026-12-14/)
    expect(manifest.times).toHaveLength(5)
    expect(Object.keys(manifest.frames ?? {})).toHaveLength(5)
  })

  it('samples known ocean points', () => {
    const gulfStream = sampleCurrentField(frame, -60, 35)
    expect(gulfStream).not.toBeNull()
    expect(gulfStream!.speed).toBeGreaterThan(0)
    expect(Number.isFinite(gulfStream!.u)).toBe(true)
    expect(Number.isFinite(gulfStream!.v)).toBe(true)
  })
})
