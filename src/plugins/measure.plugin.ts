import { APP_CONFIG } from '../config'
import { definePlugin } from '../core/plugin'
import { createMeasureTool } from '../tools/measure'

/**
 * Example tool plugin. It is registered from a file, ordered after built-ins,
 * and can be switched off in config without touching main.ts.
 */
export default definePlugin({
  id: 'tool.measure',
  name: '大圆测距',
  apiVersion: 1,
  order: 10,
  setup({ app }) {
    if (APP_CONFIG.showMeasureDemo) app.registerTool(createMeasureTool())
  },
})
