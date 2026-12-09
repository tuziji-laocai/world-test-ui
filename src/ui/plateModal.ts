import { platePolygons, hasPlate } from '../plates/data'
import { drawPlateContour, drawPlatePlan } from './plateDrawing'

let backdrop: HTMLElement | null = null
let keyHandler: ((event: KeyboardEvent) => void) | null = null

export { hasPlate }

export function closePlateModal(): void {
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler)
    keyHandler = null
  }
  backdrop?.remove()
  backdrop = null
}

export function openPlateModal(id: string, title: string, note?: string): void {
  const plate = platePolygons.plates[id]
  if (!plate) return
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
        <p class="plate-eyebrow">板块平面图</p>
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
    if (plan) drawPlatePlan(plan, plate)
    if (contour) drawPlateContour(contour, plate)
    closeButton.focus()
  })
}
