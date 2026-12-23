import { type City, MAX_THEMES, THEME_COLORS, type Theme, type ThemeInput } from '../model'
import { el } from './dom'
import { show, titled } from './dialogs'
import { colorField, nameField } from './fields'
import { createInlineEditor, focusByKey, redraw } from './inline-editor'

/** Theme changes may throw a ChangeError, which is shown in the form. */
export interface ThemeActions {
  addTheme(input: ThemeInput): void
  editTheme(themeId: string, input: ThemeInput): void
  /** Asks first; resolves when the question is answered. */
  deleteTheme(theme: Theme): Promise<void>
}

export interface ThemesDialog {
  closed: Promise<boolean>
  update(city: City): void
}

const NEW_THEME = 'new'

export function openThemesDialog(initial: City, actions: ThemeActions): ThemesDialog {
  const dialog = titled('Themes')
  const body = el('div')
  const close = el('button', { type: 'button', onclick: () => dialog.close() }, 'Close')
  dialog.append(
    el('p', { className: 'hint' }, 'Each theme is a district of your city.'),
    body,
    el('div', { className: 'actions' }, close),
  )

  let city = initial
  const focusKey = (key: string) => focusByKey(body, close, key)
  const editor = createInlineEditor(render, focusKey)

  function render(): void {
    const full = city.themes.length >= MAX_THEMES
    redraw(
      body,
      close,
      el('ul', { className: 'themes' }, ...city.themes.map(themeRow)),
      editor.form(NEW_THEME) ??
        (full
          ? el('p', { className: 'hint' }, `Your city has ${MAX_THEMES} themes, which is the most it can hold.`)
          : el('button', { type: 'button', className: 'add', data: { key: 'add-theme' }, onclick: () => openForm(null) }, '+ Add theme')),
    )
  }

  function themeRow(theme: Theme): HTMLElement {
    const form = editor.form(theme.id)
    if (form) return el('li', {}, form)
    const count = city.houses.filter((h) => h.themeId === theme.id).length
    const swatch = el('span', { className: 'swatch' })
    swatch.style.background = theme.color
    const button = (action: 'edit' | 'delete', label: string, onclick: () => void) =>
      el(
        'button',
        {
          type: 'button',
          className: action === 'delete' ? 'small danger' : 'small',
          data: { key: `${action}-${theme.id}` },
          onclick,
          attrs: { 'aria-label': `${label} theme ${theme.name}` },
        },
        label,
      )
    return el(
      'li',
      {},
      swatch,
      el('span', { className: 'theme-name' }, theme.name),
      el('span', { className: 'frequency' }, count === 1 ? '1 house' : `${count} houses`),
      button('edit', 'Edit', () => openForm(theme)),
      button('delete', 'Delete', async () => {
        await actions.deleteTheme(theme)
        focusKey(`delete-${theme.id}`)
      }),
    )
  }

  function openForm(theme: Theme | null): void {
    const unused = THEME_COLORS.find((c) => !city.themes.some((t) => t.color === c.value))
    const name = nameField(theme ? 'Theme' : 'New theme', theme?.name ?? '')
    const color = colorField(theme?.color ?? (unused ?? THEME_COLORS[0]).value)
    const values = () => ({ name: name.input.value, color: color.value() })
    editor.edit({
      key: theme?.id ?? NEW_THEME,
      returnKey: theme ? `edit-${theme.id}` : 'add-theme',
      fields: [name.element, color.element],
      input: name.input,
      submitLabel: theme ? 'Save' : 'Add',
      submit: () => (theme ? actions.editTheme(theme.id, values()) : actions.addTheme(values())),
    })
  }

  render()
  return {
    closed: show(dialog),
    update(next) {
      city = next
      const key = editor.key()
      if (key !== null && key !== NEW_THEME && !city.themes.some((t) => t.id === key)) editor.reset()
      render()
    },
  }
}
