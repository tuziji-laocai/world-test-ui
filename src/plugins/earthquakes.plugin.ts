import { definePlugin } from '../core/plugin'
import { createEarthquakeLayer } from '../layers/events'

export default definePlugin({
  id: 'layer.earthquakes',
  name: 'USGS 地震',
  apiVersion: 1,
  order: 50,
  setup({ app }) {
    app.registerLayer(createEarthquakeLayer())
  },
})
