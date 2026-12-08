import type { DetailsModel } from '../core/types'
import type { LayoutRefs } from './layout'

export function renderDetails(refs: LayoutRefs, model: DetailsModel | null): void {
  if (!model) {
    refs.info.hidden = true
    return
  }
  refs.info.hidden = false
  refs.infoTitle.textContent = model.title
  refs.info.dataset.kind = model.kind

  const fragment = document.createDocumentFragment()
  for (const row of model.rows) {
    const term = document.createElement('dt')
    term.textContent = row.label
    const value = document.createElement('dd')
    value.textContent = row.value
    fragment.append(term, value)
  }
  refs.infoRows.replaceChildren(fragment)
  refs.infoNote.textContent = model.note ?? ''
  refs.infoNote.hidden = !model.note
}
