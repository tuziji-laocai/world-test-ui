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
    const groupFor = (category: string): string => {
      if (category === '构造板块' || category === '地勘') return '构造'
      if (category === '人文地理') return '人文'
      if (category === '海洋地理') return '海洋'
      if (category === '自然地理') return '自然'
      return '其他'
    }
    for (const group of knowledgePacks.groups) {
      const layer = createKnowledgeLayer(group.category, group.entries, group.color)
      if (group.category === '地勘') layer.title = '火山地震带（示例）'
      else if (group.category === '海洋地理') layer.title = '海洋知识（示例）'
      layer.group = groupFor(group.category)
      layer.source = 'data/knowledge/*.json 示例数据包'
      app.registerLayer(layer)
    }
  },
})
