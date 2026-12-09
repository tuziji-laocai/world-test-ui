import { APP_CONFIG } from '../config'
import { definePlugin } from '../core/plugin'
import { knowledgePacks } from '../knowledge/packs'
import { createKnowledgeLayer } from '../layers/knowledge'

/**
 * Data-pack discovery is shared with the 2D fallback via knowledge/packs.ts.
 * Each top-level category becomes a layer.
 */

export default definePlugin({
  id: 'layer.knowledge',
  name: '知识数据包',
  apiVersion: 1,
  order: 40,
  setup({ app }) {
    if (!APP_CONFIG.showKnowledgeLayers) return
    for (const error of knowledgePacks.errors) console.error('[knowledge]', error)
    for (const group of knowledgePacks.groups) {
      app.registerLayer(createKnowledgeLayer(group.category, group.entries, group.color))
    }
  },
})
