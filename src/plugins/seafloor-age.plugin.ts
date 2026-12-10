import { definePlugin } from '../core/plugin'
import { seafloorAgeLayer } from '../layers/lineData'

export default definePlugin({
  id: 'layer.seafloor-age',
  name: 'EarthByte 洋壳年龄',
  apiVersion: 1,
  order: 53,
  setup({ app }) {
    app.registerLayer(seafloorAgeLayer)
  },
})
