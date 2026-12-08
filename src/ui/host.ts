import type { UiHost } from '../core/plugin'
import type { LayoutRefs } from './layout'

export function createUiHost(refs: LayoutRefs): UiHost {
  return {
    addStageOverlay(element) {
      element.classList.add('stage-overlay')
      refs.stage.append(element)
      return () => element.remove()
    },
    addHeaderAction(element) {
      element.classList.add('header-action')
      refs.topbarActions.append(element)
      return () => element.remove()
    },
  }
}
