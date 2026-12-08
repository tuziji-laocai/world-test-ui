import { APP_CONFIG } from '../config'
import { definePlugin } from '../core/plugin'
import { loadKnowledgePacks, type KnowledgePack } from '../knowledge/loader'
import type { KnowledgeDataset } from '../knowledge/types'
import { createKnowledgeLayer } from '../layers/knowledge'

/**
 * Data-pack discovery: drop a JSON file in data/knowledge/ and its top-level
 * categories become layers automatically. No source edit, no registration list.
 */
const modules = import.meta.glob<{ default: KnowledgeDataset }>('../../data/knowledge/*.json', {
  eager: true,
})

const packs: KnowledgePack[] = Object.entries(modules).map(([path, module]) => ({
  name: path.split('/').pop() ?? path,
  dataset: module.default,
}))

const loaded = loadKnowledgePacks(packs)

export default definePlugin({
  id: 'layer.knowledge',
  name: '知识数据包',
  apiVersion: 1,
  order: 40,
  setup({ app }) {
    if (!APP_CONFIG.showKnowledgeLayers) return
    for (const error of loaded.errors) console.error('[knowledge]', error)
    for (const group of loaded.groups) {
      app.registerLayer(createKnowledgeLayer(group.category, group.entries, group.color))
    }
  },
})
