import { ChangeError, type Frequency, MAX_NAME, THEME_COLORS, type Theme, UNASSIGNED_COLOR, UNASSIGNED_NAME } from '../model'
import { el } from './dom'

let nextId = 0

export function nameField(label: string, value: string) {
  const id = `field-${nextId++}`
  const input = el('input', { id, type: 'text', value, maxLength: MAX_NAME, autocomplete: 'off' })
  return { element: el('div', { className: 'field' }, el('label', { htmlFor: id }, label), input), input }
}

export function frequencyField(label: string, value: Frequency) {
  const id = `field-${nextId++}`
  const select = el('select', { id }, el('option', { value: 'daily' }, 'Daily'), el('option', { value: 'weekly' }, 'Weekly'))
  select.value = value
  return {
    element: el('div', { className: 'field' }, el('label', { htmlFor: id }, label), select),
    value: () => select.value as Frequency,
  }
}

export function errorText() {
  const element = el('p', { className: 'error', attrs: { role: 'alert' } })
  return {
    element,
    /** Runs a change and shows why it was refused, if it was. */
    attempt(change: () => void): boolean {
      element.textContent = ''
      try {
        change()
        return true
      } catch (error) {
        if (!(error instanceof ChangeError)) throw error
        element.textContent = error.message
        return false
      }
    },
  }
}

export function themeField(themes: Theme[], value: string | null, onChange?: (themeId: string | null) => void) {
  const id = `field-${nextId++}`
  const select = el(
    'select',
    { id, data: { key: 'theme' }, onchange: () => onChange?.(select.value || null) },
    ...themes.map((theme) => el('option', { value: theme.id }, theme.name)),
    el('option', { value: '' }, UNASSIGNED_NAME),
  )
  select.value = value ?? ''
  const element = el('div', { className: 'field theme-field' }, el('label', { htmlFor: id }, 'Theme'), select)
  const mark = () => {
    const color = themes.find((theme) => theme.id === select.value)?.color
    element.style.setProperty('--theme', color ?? UNASSIGNED_COLOR)
  }
  select.addEventListener('change', mark)
  mark()
  return { element, value: () => select.value || null }
}

export function colorField(value: string) {
  const name = `color-${nextId++}`
  const options = THEME_COLORS.map((color) => {
    const input = el('input', { type: 'radio', name, value: color.value, checked: color.value === value, attrs: { 'aria-label': color.name } })
    const element = el('label', { className: 'color-option', title: color.name }, input)
    element.style.background = color.value
    return { input, element }
  })
  return {
    element: el('fieldset', { className: 'colors' }, el('legend', {}, 'Colour'), ...options.map((o) => o.element)),
    value: () => options.find((o) => o.input.checked)?.input.value ?? value,
  }
}
