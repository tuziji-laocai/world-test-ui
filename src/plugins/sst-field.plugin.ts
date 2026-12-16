import { definePlugin } from '../core/plugin'
import { createSstLayer } from '../layers/sstField'

export default definePlugin({
  id: 'layer.sst-field',
  name: 'NOAA OISST 海表温度',
  apiVersion: 1,
  order: 56,
  setup({ app }) {
    app.registerLayer(createSstLayer({ sunDirection: app.getSunDirectionVector() }))
  },
})
