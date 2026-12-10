import { formatArea, plateCatalog, type PlateInfo } from '../plates/catalog'

let backdrop: HTMLElement | null = null
let keyHandler: ((event: KeyboardEvent) => void) | null = null

export function closePlateBrowser(): void {
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler)
    keyHandler = null
  }
  backdrop?.remove()
  backdrop = null
}

export function openPlateBrowser(onSelect: (info: PlateInfo) => void): void {
  closePlateBrowser()

  const overlay = document.createElement('div')
  overlay.className = 'plate-browser-backdrop'
  const dialog = document.createElement('section')
  dialog.className = 'plate-browser'
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.innerHTML = `
    <header class="plate-browser-head">
      <div>
        <p class="plate-eyebrow">PB2002 · 51 PLATES</p>
        <h2>板块列表</h2>
      </div>
      <button class="icon-btn plate-browser-close" type="button" aria-label="关闭">×</button>
    </header>
    <input class="plate-search" type="search" placeholder="搜索板块名称 / 代码" aria-label="搜索板块" />
    <div class="plate-filter" role="group" aria-label="板块筛选">
      <button type="button" data-filter="all" class="is-active">全部</button>
      <button type="button" data-filter="major">主要板块</button>
      <button type="button" data-filter="small">小板块</button>
    </div>
    <div class="plate-results"></div>
  `

  const closeButton = dialog.querySelector<HTMLButtonElement>('.plate-browser-close')
  const search = dialog.querySelector<HTMLInputElement>('.plate-search')
  const results = dialog.querySelector<HTMLElement>('.plate-results')
  const filterButtons = [...dialog.querySelectorAll<HTMLButtonElement>('.plate-filter button')]
  if (!closeButton || !search || !results) return

  let filter: 'all' | 'major' | 'small' = 'all'
  let query = ''

  const render = (): void => {
    const normalized = query.trim().toLowerCase()
    const items = plateCatalog.filter((info) => {
      if (filter === 'major' && !info.meta.major) return false
      if (filter === 'small' && info.meta.major) return false
      if (!normalized) return true
      return (
        info.name.toLowerCase().includes(normalized) ||
        info.meta.code.toLowerCase().includes(normalized) ||
        info.entry.tags?.some((tag) => tag.toLowerCase().includes(normalized))
      )
    })
    results.replaceChildren(
      ...items.map((info) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'plate-result'
        const title = document.createElement('span')
        title.className = 'plate-result-name'
        title.textContent = info.name
        const meta = document.createElement('span')
        meta.className = 'plate-result-meta'
        meta.textContent = `${info.meta.major ? '主要' : '小型'} · ${info.meta.type} · ${formatArea(info.meta.areaKm2)} · ${info.meta.code}`
        button.append(title, meta)
        button.addEventListener('click', () => {
          closePlateBrowser()
          onSelect(info)
        })
        return button
      }),
    )
    if (items.length === 0) {
      const empty = document.createElement('p')
      empty.className = 'plate-result-empty'
      empty.textContent = '没有匹配的板块'
      results.append(empty)
    }
  }

  closeButton.addEventListener('click', closePlateBrowser)
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePlateBrowser()
  })
  search.addEventListener('input', () => {
    query = search.value
    render()
  })
  for (const button of filterButtons) {
    button.addEventListener('click', () => {
      filter = (button.dataset.filter as typeof filter) ?? 'all'
      for (const item of filterButtons) item.classList.toggle('is-active', item === button)
      render()
    })
  }
  keyHandler = (event) => {
    if (event.key === 'Escape') closePlateBrowser()
  }
  document.addEventListener('keydown', keyHandler)

  overlay.append(dialog)
  document.body.append(overlay)
  backdrop = overlay
  render()
  search.focus()
}
