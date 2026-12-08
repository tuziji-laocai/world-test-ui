import { definePlugin } from '../core/plugin'
import type { ViewpointPack } from '../core/viewpoint'

const pack: ViewpointPack = {
  id: '__ID__',
  label: '__NAME__',
  scope: 'schematic',
  source: '本地示例（替换为你的来源）',
  disclaimer: '示例视角，非官方数据，不能作为正式地图使用。',
}

export default definePlugin({
  id: '__ID__',
  name: '__NAME__',
  apiVersion: 1,
  order: 30,
  setup({ app }) {
    app.registerViewpoint(pack)
  },
})
