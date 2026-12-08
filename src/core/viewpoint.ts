/**
 * A viewpoint describes *how* boundaries and territorial presentation are
 * sourced. Code never invents territorial claims: a pack either names an
 * official approval (and must be supplied by the deployer) or is explicitly
 * schematic.
 */
export type ViewpointScope = 'schematic' | 'official' | 'custom'

export interface ViewpointPack {
  id: string
  label: string
  scope: ViewpointScope
  /** Human-readable data source, e.g. an official map service. */
  source: string
  /** Shown next to the map at all times. */
  disclaimer: string
  /** Required for `official`: the approval number the deployer obtained. */
  approvalNo?: string
  /** Optional maintainer-authored notice, shown on boundary data changes. */
  notice?: string
}

export function validateViewpoint(pack: ViewpointPack): string[] {
  const errors: string[] = []
  if (!pack.id.trim()) errors.push('viewpoint.id is required')
  if (!pack.label.trim()) errors.push('viewpoint.label is required')
  if (!pack.source.trim()) errors.push('viewpoint.source is required')
  if (!pack.disclaimer.trim()) errors.push('viewpoint.disclaimer is required')
  if (pack.scope === 'official' && !pack.approvalNo?.trim()) {
    errors.push('official viewpoints require approvalNo')
  }
  return errors
}
