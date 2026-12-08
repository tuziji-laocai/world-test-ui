import type { ToolPlugin } from '../core/types'
import { toolIcon } from './icons'

export function renderToolbar(
  container: HTMLElement,
  tools: ToolPlugin[],
  activeId: string | null,
  onSelect: (id: string) => void,
): void {
  const buttons = tools.map((tool, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'tool-btn'
    button.dataset.tool = tool.id
    button.title = `${tool.hint}（快捷键 ${index + 1}）`
    button.setAttribute('aria-pressed', String(tool.id === activeId))
    button.innerHTML = `${toolIcon(tool.id)}<span class="tool-label">${tool.title}</span>${
      tool.plugin ? '<span class="plugin-dot" title="插件工具"></span>' : ''
    }`
    button.addEventListener('click', () => onSelect(tool.id))
    return button
  })
  container.replaceChildren(...buttons)
}

export function updateToolbar(container: HTMLElement, activeId: string | null): void {
  for (const button of container.querySelectorAll<HTMLButtonElement>('.tool-btn')) {
    const active = button.dataset.tool === activeId
    button.classList.toggle('is-active', active)
    button.setAttribute('aria-pressed', String(active))
  }
}
