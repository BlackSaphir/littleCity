import { el } from './dom'

/** Messages above the city. Each kind is shown at most once. */
export function createNotices() {
  const element = el('div', { className: 'notices', attrs: { role: 'status' } })
  const shown = new Map<string, HTMLElement>()

  function clear(kind: string): void {
    shown.get(kind)?.remove()
    shown.delete(kind)
  }

  return {
    element,
    show(kind: string, message: string): void {
      if (shown.has(kind)) return
      const close = el('button', { type: 'button', className: 'close', onclick: () => clear(kind), attrs: { 'aria-label': 'Dismiss message' } }, '×')
      const notice = el('div', { className: 'notice' }, el('p', {}, message), close)
      shown.set(kind, notice)
      element.append(notice)
    },
    clear,
  }
}
