import { APP_CONFIG } from '../config'
import { definePlugin } from '../core/plugin'
import { graticuleLayer } from '../layers/graticule'
import { moveTool, queryTool, selectTool } from '../tools/builtin'
import { schematicViewpoint } from '../viewpoints/schematic'

/**
 * Built-ins are a plugin too, so deleting or replacing them does not require a
 * special case in main.ts.
 */
export default definePlugin({
  id: 'core.builtin',
  name: '透明球壳与三工具',
  apiVersion: 1,
  order: 0,
  setup({ app }) {
    app.registerLayer(graticuleLayer)
    app.registerTool(moveTool)
    app.registerTool(selectTool)
    app.registerTool(queryTool)
    app.registerViewpoint({
      ...schematicViewpoint,
      notice: APP_CONFIG.boundaryNotice || schematicViewpoint.notice,
    })
    app.setInitialView(APP_CONFIG.initialLongitude, APP_CONFIG.initialTilt)
  },
})
