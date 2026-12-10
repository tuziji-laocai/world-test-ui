import { definePlugin } from '../core/plugin'
import { createFaultLayer } from '../layers/lineData'

export default definePlugin({
  id: 'layer.faults',
  name: 'GEM 活动断层',
  apiVersion: 1,
  order: 52,
  setup({ app }) {
    app.registerLayer(createFaultLayer())
  },
})
