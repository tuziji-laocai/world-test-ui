import { describe, expect, it } from 'vitest'
import {
  definePlugin,
  sortPlugins,
  validatePlugin,
  validatePluginSet,
  type TerraPlugin,
} from '../src/core/plugin'

function plugin(overrides: Partial<TerraPlugin> = {}): TerraPlugin {
  return {
    id: 'demo.tool',
    name: 'Demo tool',
    apiVersion: 1,
    setup() {
      // no-op
    },
    ...overrides,
  }
}

describe('plugin contract', () => {
  it('accepts a well-formed plugin', () => {
    expect(validatePlugin(plugin())).toEqual([])
    expect(definePlugin(plugin()).id).toBe('demo.tool')
  })

  it('rejects bad ids, versions and missing setup', () => {
    expect(validatePlugin(plugin({ id: 'Bad Id' })).length).toBeGreaterThan(0)
    expect(
      validatePlugin(plugin({ apiVersion: 2 as unknown as 1 })).length,
    ).toBeGreaterThan(0)
    expect(
      validatePlugin(plugin({ setup: undefined as unknown as () => void })).length,
    ).toBeGreaterThan(0)
  })

  it('detects duplicate ids', () => {
    const errors = validatePluginSet([plugin(), plugin({ name: 'Other' })])
    expect(errors).toContain('duplicate plugin id: demo.tool')
  })

  it('sorts by order then id without mutating the input', () => {
    const input = [
      plugin({ id: 'b.one', order: 10 }),
      plugin({ id: 'a.two', order: 10 }),
      plugin({ id: 'c.three', order: 0 }),
    ]
    expect(sortPlugins(input).map((item) => item.id)).toEqual([
      'c.three',
      'a.two',
      'b.one',
    ])
    expect(input[0].id).toBe('b.one')
  })
})
