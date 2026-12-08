import type { ViewpointPack } from '../core/viewpoint'

/**
 * The default, explicitly non-official viewpoint. It carries no boundary data
 * and makes no territorial claim; it exists so the UI can show provenance and
 * so deployers have a slot to plug an approved official pack into.
 */
export const schematicViewpoint: ViewpointPack = {
  id: 'schematic',
  label: '示意模式',
  scope: 'schematic',
  source: 'Natural Earth 1:110m 陆地轮廓（公有领域）',
  disclaimer:
    '示意数据，仅用于界面演示，不作为领土表述依据；正式发布请接入带审图号的官方标准地图。',
  notice: '',
}
