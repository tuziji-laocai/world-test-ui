import { definePlugin } from '../core/plugin'
import { createCurrentLayer } from '../layers/currents'

export default definePlugin({
  id: 'layer.currents',
  name: '主要表层洋流',
  apiVersion: 1,
  order: 54,
  setup({ app }) {
    app.registerLayer(createCurrentLayer())
  },
})
