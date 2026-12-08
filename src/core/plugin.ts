import type { GlobeApp } from './app'

/** UI insertion points available to plugins. */
export interface UiHost {
  /** Add an absolutely positioned element inside the stage; returns a disposer. */
  addStageOverlay(element: HTMLElement): () => void
  /** Add a control to the top-right header area; returns a disposer. */
  addHeaderAction(element: HTMLElement): () => void
}

export interface PluginContext {
  app: GlobeApp
  ui: UiHost
}

/**
 * A plugin is the only supported way to add a tool, layer, viewpoint or UI
 * contribution. `apiVersion` is bumped only on breaking host changes.
 */
export interface TerraPlugin {
  id: string
  name: string
  apiVersion: 1
  /** Lower runs first; ties break on id. Built-ins use 0. */
  order?: number
  setup(context: PluginContext): void
}

export function definePlugin(plugin: TerraPlugin): TerraPlugin {
  return plugin
}

const ID_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9-]+)*$/

export function validatePlugin(plugin: TerraPlugin): string[] {
  const errors: string[] = []
  if (!ID_PATTERN.test(plugin.id)) {
    errors.push(`plugin id must be lower-case and dotted/kebab, got "${plugin.id}"`)
  }
  if (!plugin.name?.trim()) errors.push(`plugin name is required: ${plugin.id}`)
  if (plugin.apiVersion !== 1) errors.push(`unsupported apiVersion for ${plugin.id}`)
  if (typeof plugin.setup !== 'function') errors.push(`setup() is required: ${plugin.id}`)
  return errors
}

export function validatePluginSet(plugins: TerraPlugin[]): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const plugin of plugins) {
    errors.push(...validatePlugin(plugin))
    if (seen.has(plugin.id)) errors.push(`duplicate plugin id: ${plugin.id}`)
    seen.add(plugin.id)
  }
  return errors
}

export function sortPlugins(plugins: TerraPlugin[]): TerraPlugin[] {
  return [...plugins].sort(
    (a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id),
  )
}
