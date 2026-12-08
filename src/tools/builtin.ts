import type { ToolPlugin } from '../core/types'

export const moveTool: ToolPlugin = {
  id: 'move',
  title: '移动',
  hint: '拖拽旋转 · 滚轮缩放 · 双击放大',
  cursor: 'grab',
}

export const selectTool: ToolPlugin = {
  id: 'select',
  title: '选择',
  hint: '点击位置，标出并查看经纬度与壳类型',
  cursor: 'pointer',
  onPointerUp(sample, host) {
    if (!sample.lonLat) return
    host.setSelection(sample.lonLat)
    host.showDetails(sample.feature?.details ?? host.describePlace(sample.lonLat))
  },
}

export const queryTool: ToolPlugin = {
  id: 'query',
  title: '查询',
  hint: '点击任意位置，查看坐标与壳类型',
  cursor: 'crosshair',
  onPointerUp(sample, host) {
    if (!sample.lonLat) return
    host.setSelection(null)
    host.showDetails(sample.feature?.details ?? host.describePlace(sample.lonLat))
  },
}
