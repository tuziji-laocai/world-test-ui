import { definePlugin } from '../core/plugin'
import { earthquakeLayer } from '../layers/events'

export default definePlugin({
  id: 'layer.earthquakes',
  name: 'USGS 地震',
  apiVersion: 1,
  order: 50,
  setup({ app }) {
    app.registerLayer(earthquakeLayer)
  },
})
