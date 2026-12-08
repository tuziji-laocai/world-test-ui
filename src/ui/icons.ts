/** Inline tool icons; no external assets so the demo works offline. */
const icons: Record<string, string> = {
  move: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="6.2"/><path d="M12 2.6v2.8M12 18.6v2.8M2.6 12h2.8M18.6 12h2.8"/><path d="m9.6 9.6 2.4-1.9 2.4 1.9M9.6 14.4l2.4 1.9 2.4-1.9"/></svg>`,
  select: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 3.5 18 12.2l-5.4 1.1-2.9 5.2z"/><circle cx="17.5" cy="6.5" r="1.6"/></svg>`,
  query: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/><path d="M10.5 7.8v5.4M7.8 10.5h5.4"/></svg>`,
  measure: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.8 16.4 16.4 3.8l3.8 3.8L7.6 20.2z"/><path d="m7 13.2 2 2M10 10.2l2 2M13 7.2l2 2"/></svg>`,
}

export function toolIcon(id: string): string {
  return (
    icons[id] ??
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="7"/></svg>`
  )
}
