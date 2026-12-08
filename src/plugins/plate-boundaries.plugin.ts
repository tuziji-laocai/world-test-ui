import { definePlugin } from '../core/plugin'
import { plateBoundariesLayer } from '../layers/plateBoundaries'

export default definePlugin({
  id: 'layer.plate-boundaries',
  name: 'PB2002 板块边界',
  apiVersion: 1,
  order: 20,
  setup({ app }) {
    app.registerLayer(plateBoundariesLayer)
  },
})
