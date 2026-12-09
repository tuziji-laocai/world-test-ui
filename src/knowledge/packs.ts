import { loadKnowledgePacks, type KnowledgePack, type KnowledgeLoadResult } from './loader'
import type { KnowledgeDataset } from './types'

/**
 * Single source of truth for data/knowledge/*.json, shared by the 3D knowledge
 * plugin and the 2D fallback.
 */
const modules = import.meta.glob<{ default: KnowledgeDataset }>('../../data/knowledge/*.json', {
  eager: true,
})

const packs: KnowledgePack[] = Object.entries(modules).map(([path, module]) => ({
  name: path.split('/').pop() ?? path,
  dataset: module.default,
}))

export const knowledgePacks: KnowledgeLoadResult = loadKnowledgePacks(packs)
