import { definePlugin } from '../core/plugin'
import { createCurrentFieldLayer } from '../layers/currentField'

export default definePlugin({
  id: 'layer.current-field',
  name: 'HYCOM 流场',
  apiVersion: 1,
  order: 55,
  setup({ app }) {
    app.registerLayer(createCurrentFieldLayer())
  },
})
