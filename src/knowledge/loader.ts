import { validateKnowledgeDataset, type KnowledgeDataset, type KnowledgeEntry } from './types'

export interface KnowledgePack {
  /** File name for error messages. */
  name: string
  dataset: KnowledgeDataset
}

export interface KnowledgeGroup {
  category: string
  color: string
  entries: KnowledgeEntry[]
}

export interface KnowledgeLoadResult {
  groups: KnowledgeGroup[]
  errors: string[]
}

const CATEGORY_ORDER = [
  '自然地理',
  '人文地理',
  '地勘',
  '构造板块',
  '小板块',
  '海洋地理',
  '环境与灾害',
  '天文地理',
  '其他',
]

const CATEGORY_COLORS: Record<string, string> = {
  自然地理: '#3fbf8f',
  人文地理: '#f0b46e',
  地勘: '#ff8a5c',
  构造板块: '#b79bff',
  小板块: '#7fd6c1',
  海洋地理: '#6fc2ff',
  环境与灾害: '#c9e36b',
  天文地理: '#c9a7ff',
  其他: '#d8c18a',
}

const FALLBACK_COLOR = '#d8c18a'

export function categoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? FALLBACK_COLOR
}

function categoryIndex(category: string): number {
  const index = CATEGORY_ORDER.indexOf(category)
  return index === -1 ? CATEGORY_ORDER.length : index
}

/**
 * Pure data-pipeline step: validate packs, deduplicate entry ids across packs,
 * group by the first category segment, and keep only categories that have at
 * least one located entry.
 */
export function loadKnowledgePacks(packs: KnowledgePack[]): KnowledgeLoadResult {
  const errors: string[] = []
  const seen = new Set<string>()
  const byCategory = new Map<string, KnowledgeEntry[]>()

  for (const pack of packs) {
    const packErrors = validateKnowledgeDataset(pack.dataset)
    if (packErrors.length > 0) {
      errors.push(`${pack.name}: ${packErrors.join('; ')}`)
      continue
    }
    for (const entry of pack.dataset.entries) {
      if (seen.has(entry.id)) {
        errors.push(`duplicate entry id "${entry.id}" (${pack.name})`)
        continue
      }
      seen.add(entry.id)
      const category = entry.categoryPath[0] || '其他'
      const list = byCategory.get(category) ?? []
      list.push(entry)
      byCategory.set(category, list)
    }
  }

  const groups = [...byCategory.entries()]
    .filter(([, entries]) => entries.some((entry) => Boolean(entry.location || entry.geometry)))
    .sort(
      ([a], [b]) => categoryIndex(a) - categoryIndex(b) || a.localeCompare(b, 'zh-CN'),
    )
    .map(([category, entries]) => ({ category, color: categoryColor(category), entries }))

  return { groups, errors }
}
