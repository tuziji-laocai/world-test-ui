import type { TerraPlugin } from '../core/plugin'
import { sortPlugins } from '../core/plugin'

interface PluginModule {
  default?: TerraPlugin
}

/**
 * Drop a `*.plugin.ts` file in this directory and it is picked up on the next
 * dev/build; no import or registration list to edit. Explicit imports are used
 * by tests so the glob is the only Vite-specific piece.
 */
const modules = import.meta.glob<PluginModule>('./*.plugin.ts', { eager: true })

const discovered: TerraPlugin[] = []
for (const [path, module] of Object.entries(modules)) {
  if (!module.default) {
    console.warn(`[plugins] ${path} has no default export; skipped`)
    continue
  }
  discovered.push(module.default)
}

export const plugins: TerraPlugin[] = sortPlugins(discovered)
