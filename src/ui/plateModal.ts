import { hasPlate } from '../plates/data'
import { formatArea, plateById, type PlateInfo } from '../plates/catalog'
import type { PlateContent } from '../plates/content'
import { drawPlateContour, drawPlatePlan } from './plateDrawing'

let backdrop: HTMLElement | null = null
let keyHandler: ((event: KeyboardEvent) => void) | null = null

export { hasPlate }

const FALLBACK_SOURCES = [
  {
    label: 'Bird (2003), An updated digital model of plate boundaries',
    url: 'https://doi.org/10.1029/2001GC000252',
  },
  {
    label: 'DeMets et al. (2010), Geologically current plate motions',
    url: 'https://doi.org/10.1111/j.1365-246X.2009.04491.x',
  },
]

function section(title: string, className: string): HTMLElement {
  const wrap = document.createElement('article')
  wrap.className = className
  const heading = document.createElement('h4')
  heading.textContent = title
  wrap.append(heading)
  return wrap
}

function paragraph(text: string): HTMLParagraphElement {
  const p = document.createElement('p')
  p.textContent = text
  return p
}

function list(items: string[]): HTMLUListElement {
  const ul = document.createElement('ul')
  for (const item of items) {
    const li = document.createElement('li')
    li.textContent = item
    ul.append(li)
  }
  return ul
}

function appendSources(parent: HTMLElement, sources: PlateContent['sources']): void {
  const box = document.createElement('div')
  box.className = 'plate-sources'
  const label = document.createElement('span')
  label.textContent = '参考文献：'
  box.append(label)
  for (const source of sources) {
    const anchor = document.createElement('a')
    anchor.href = source.url
    anchor.target = '_blank'
    anchor.rel = 'noopener noreferrer'
    anchor.textContent = source.label
    box.append(anchor)
  }
  parent.append(box)
}

function renderPlateContent(dialog: HTMLElement, info: PlateInfo): void {
  const content = info.content
  const wrapper = document.createElement('section')
  wrapper.className = 'plate-content'

  const head = document.createElement('div')
  head.className = 'plate-content-head'
  const heading = document.createElement('h3')
  heading.textContent = content ? '板块资料' : '资料摘要'
  const lead = document.createElement('p')
  lead.className = 'plate-content-lead'
  lead.textContent = `${info.meta.major ? '主要板块' : '小板块'} · ${info.meta.type} · ${formatArea(info.meta.areaKm2)}`
  head.append(heading, lead)
  wrapper.append(head)

  if (content) {
    const grid = document.createElement('div')
    grid.className = 'plate-content-grid'

    const overview = section('概况', 'plate-content-overview')
    for (const text of content.overview) overview.append(paragraph(text))
    if (content.crust) overview.append(paragraph(`地壳：${content.crust}`))
    grid.append(overview)

    if (content.features.length) {
      const features = section('地质特征', '')
      features.append(list(content.features))
      grid.append(features)
    }

    const boundaries = section('边界与运动', '')
    boundaries.append(paragraph(content.motion))
    if (content.boundaries.length) boundaries.append(list(content.boundaries))
    grid.append(boundaries)

    wrapper.append(grid)
    appendSources(wrapper, content.sources)
  } else {
    wrapper.append(
      paragraph(`${info.entry.summary}`),
      paragraph(
        '该板块的专题文献内容仍在整理中；当前展示 PB2002 几何、面积、邻接板块与欧拉极数据。',
      ),
    )
    appendSources(wrapper, FALLBACK_SOURCES)
  }

  const footer = dialog.querySelector('.plate-footer')
  dialog.insertBefore(wrapper, footer ?? null)
}

export function closePlateModal(): void {
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler)
    keyHandler = null
  }
  backdrop?.remove()
  backdrop = null
}

export function openPlateModal(id: string, title: string, note?: string): void {
  const info = plateById.get(id)
  if (!info) return
  closePlateModal()

  const overlay = document.createElement('div')
  overlay.className = 'plate-modal-backdrop'

  const dialog = document.createElement('div')
  dialog.className = 'plate-modal'
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.innerHTML = `
    <header class="plate-head">
      <div>
        <p class="plate-eyebrow">板块平面图与资料</p>
        <h2 class="plate-title"></h2>
      </div>
      <button class="icon-btn plate-close" type="button" aria-label="关闭">×</button>
    </header>
    <p class="plate-note" hidden></p>
    <div class="plate-figures">
      <figure>
        <canvas class="plate-plan"></canvas>
        <figcaption>板块平面图 · 等距圆柱</figcaption>
      </figure>
      <figure>
        <canvas class="plate-contour"></canvas>
        <figcaption>示意等高线 · 非真实高程</figcaption>
      </figure>
    </div>
    <p class="plate-footer">平面轮廓：PB2002（简化） · 等高线由程序生成，仅作示意</p>
  `

  const titleElement = dialog.querySelector<HTMLElement>('.plate-title')
  const noteElement = dialog.querySelector<HTMLElement>('.plate-note')
  const closeButton = dialog.querySelector<HTMLButtonElement>('.plate-close')
  if (!titleElement || !noteElement || !closeButton) return
  titleElement.textContent = title
  if (note) {
    noteElement.textContent = note
    noteElement.hidden = false
  }
  renderPlateContent(dialog, info)

  const close = (): void => closePlateModal()
  closeButton.addEventListener('click', close)
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close()
  })
  keyHandler = (event) => {
    if (event.key === 'Escape') close()
  }
  document.addEventListener('keydown', keyHandler)

  overlay.append(dialog)
  document.body.append(overlay)
  backdrop = overlay

  requestAnimationFrame(() => {
    const plan = dialog.querySelector<HTMLCanvasElement>('.plate-plan')
    const contour = dialog.querySelector<HTMLCanvasElement>('.plate-contour')
    if (plan) drawPlatePlan(plan, info.polygon)
    if (contour) drawPlateContour(contour, info.polygon)
    closeButton.focus()
  })
}
