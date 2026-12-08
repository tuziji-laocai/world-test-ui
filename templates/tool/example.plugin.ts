import { definePlugin } from '../core/plugin'
import type { ToolPlugin } from '../core/types'

const tool: ToolPlugin = {
  id: '__ID__',
  title: '__NAME__',
  hint: '点击地图，查看示例工具的输出',
  cursor: 'crosshair',
  plugin: true,
  onPointerUp(sample, host) {
    if (!sample.lonLat) return
    host.showDetails({
      title: '__NAME__',
      kind: 'tool',
      rows: [
        { label: '纬度', value: sample.lonLat.lat.toFixed(2) },
        { label: '经度', value: sample.lonLat.lon.toFixed(2) },
      ],
      note: '复制自 templates/tool；改这段逻辑就是你的工具。',
    })
  },
}

export default definePlugin({
  id: '__ID__',
  name: '__NAME__',
  apiVersion: 1,
  order: 10,
  setup({ app }) {
    app.registerTool(tool)
  },
})
