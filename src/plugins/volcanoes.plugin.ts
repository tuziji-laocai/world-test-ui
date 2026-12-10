import { definePlugin } from '../core/plugin'
import { createVolcanoLayer } from '../layers/events'

export default definePlugin({
  id: 'layer.volcanoes',
  name: 'Smithsonian 火山',
  apiVersion: 1,
  order: 51,
  setup({ app }) {
    app.registerLayer(createVolcanoLayer())
  },
})
