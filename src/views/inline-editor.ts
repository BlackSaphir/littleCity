import { el } from './dom'
import { errorText } from './fields'

export interface EditorOptions {
  /** What is being edited; `form(key)` returns the form while it is open. */
  key: string
  /** Button that gets the focus back when the form closes. */
  returnKey: string
  fields: HTMLElement[]
  input: HTMLInputElement
  submitLabel: string
  /** May throw a ChangeError, which is shown in the form. */
  submit(): void
  remove?: { disabledReason: string; run(): void }
}

/**
 * One open form inside a list that is drawn again after every change.
 * The form element itself is kept, so typed text is not lost.
 */
export function createInlineEditor(draw: () => void, focusKey: (key: string) => void) {
  let open: { key: string; form: HTMLFormElement } | null = null

  return {
    form: (key: string): HTMLFormElement | null => (open?.key === key ? open.form : null),
    key: () => open?.key ?? null,
    reset(): void {
      open = null
    },

    edit({ key, returnKey, fields, input, submitLabel, submit, remove }: EditorOptions): void {
      const error = errorText()

      const close = () => {
        open = null
        draw()
        focusKey(returnKey)
      }
      const run = (change: () => void) => {
        const current = open
        const ok = error.attempt(() => {
          // Closed during the change, because the change draws the list again.
          open = null
          try {
            change()
          } catch (reason) {
            open = current
            throw reason
          }
        })
        if (ok) focusKey(returnKey)
        else input.focus()
      }

      const buttons = el(
        'div',
        { className: 'actions' },
        el('button', { type: 'button', onclick: close }, 'Cancel'),
        el('button', { type: 'submit', className: 'primary' }, submitLabel),
      )
      if (remove) {
        const { disabledReason } = remove
        buttons.prepend(
          el(
            'button',
            { type: 'button', className: 'danger', disabled: disabledReason !== '', title: disabledReason, onclick: () => run(remove.run) },
            'Delete',
          ),
        )
      }
      const form = el(
        'form',
        {
          className: 'inline-form',
          noValidate: true,
          onsubmit: (event: SubmitEvent) => {
            event.preventDefault()
            run(submit)
          },
          onkeydown: (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            // Only the form closes, not the panel or dialog around it.
            event.stopPropagation()
            event.preventDefault()
            close()
          },
        },
        ...fields,
        error.element,
        buttons,
      )
      open = { key, form }
      draw()
      input.focus()
    },
  }
}

/** Replaces the content and keeps the keyboard focus where it was. */
export function redraw(container: HTMLElement, fallback: HTMLElement, ...children: Node[]): void {
  const focused = container.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null
  container.replaceChildren(...children)
  if (!focused) return
  if (container.contains(focused)) focused.focus()
  else focusByKey(container, fallback, focused.dataset.key)
}

/** Focuses the element with this data-key, or the fallback if there is none. */
export function focusByKey(container: HTMLElement, fallback: HTMLElement, key: string | undefined): void {
  const target = [...container.querySelectorAll<HTMLElement>('[data-key]')].find((e) => e.dataset.key === key)
  ;(target ?? fallback).focus()
}
