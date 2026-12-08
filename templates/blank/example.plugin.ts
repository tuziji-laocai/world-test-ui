import { definePlugin } from '../core/plugin'

/**
 * Empty plugin for arbitrary work. `setup({ app, ui })` gives you the globe
 * and the two UI slots; delete what you do not need.
 */
export default definePlugin({
  id: '__ID__',
  name: '__NAME__',
  apiVersion: 1,
  order: 100,
  setup() {
    // const overlay = document.createElement('div')
    // overlay.textContent = 'hello'
    // ui.addStageOverlay(overlay)
  },
})
