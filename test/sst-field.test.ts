// @ts-expect-error node builtins are available in the Vitest runtime
import { readFileSync } from 'node:fs'
// @ts-expect-error node builtins are available in the Vitest runtime
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import manifestJson from '../public/sst-field/manifest.json'
import { sampleSst, sstColor, type SstManifest } from '../src/layers/sstField'

const manifest = manifestJson as unknown as SstManifest
const binPath = fileURLToPath(new URL('../public/sst-field/sst-2026-12-14.bin', import.meta.url))
const buffer = readFileSync(binPath)
const cells = manifest.level.nx * manifest.level.ny
const sst = new Int16Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 2)
const frame = { manifest, time: manifest.time, sst }

describe('NOAA OISST field', () => {
  it('ships five daily 0.5 degree frames', () => {
    expect(manifest.times).toHaveLength(5)
    expect(manifest.level.nx).toBe(720)
    expect(manifest.level.ny).toBe(360)
    expect(buffer.byteLength).toBe(cells * 2)
  })

  it('samples temperature and maps a colour', () => {
    const value = sampleSst(frame, 0, 0)
    expect(value).not.toBeNull()
    expect(value!).toBeGreaterThan(-2)
    expect(value!).toBeLessThan(35)
    expect(sstColor(0).length).toBe(3)
    expect(sstColor(30)[0]).toBeGreaterThan(100)
  })
})
