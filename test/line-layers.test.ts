import { describe, expect, it } from 'vitest'
import faultJson from '../data/faults.json'
import ageJson from '../data/seafloor-age.json'

interface FaultFile {
  faults: Array<{ name: string; slip: string; lengthKm: number; points: number[] }>
}
interface AgeFile {
  lines: Array<{ age: number; points: number[] }>
}

const faults = (faultJson as unknown as FaultFile).faults
const ages = (ageJson as unknown as AgeFile).lines

describe('fault and seafloor age layers', () => {
  it('ships simplified major active faults', () => {
    expect(faults.length).toBeGreaterThan(3000)
    for (const fault of faults) {
      expect(fault.lengthKm).toBeGreaterThanOrEqual(50)
      expect(fault.points.length).toBeGreaterThanOrEqual(4)
      for (let i = 0; i < fault.points.length; i += 2) {
        expect(fault.points[i]).toBeGreaterThanOrEqual(-180)
        expect(fault.points[i]).toBeLessThanOrEqual(180)
        expect(fault.points[i + 1]).toBeGreaterThanOrEqual(-90)
        expect(fault.points[i + 1]).toBeLessThanOrEqual(90)
      }
    }
  })

  it('ships seafloor age isochrons', () => {
    expect(ages.length).toBeGreaterThan(1000)
    expect(ages.every((line) => line.age >= 0 && line.age <= 180)).toBe(true)
    expect(ages.every((line) => line.points.length >= 4)).toBe(true)
  })
})
