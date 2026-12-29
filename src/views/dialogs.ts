import type { City, Frequency, House, SubtaskInput } from '../model'
import { HOUSE_H, HOUSE_STYLES, HOUSE_W } from '../sprites/houses'
import { houseSprite } from '../sprites/image'
import type { World } from '../worlds'
import { el } from './dom'
import { errorText, frequencyField, nameField, subtasksField, themeField } from './fields'

/** Shows a dialog and waits until it is closed. Resolves to true if it was confirmed. */
export function show(dialog: HTMLDialogElement): Promise<boolean> {
  document.body.append(dialog)
  dialog.showModal()
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      dialog.remove()
      // Until Safari has updated the page, it ignores focus() on elements the dialog had blocked.
      document.body.getBoundingClientRect()
      resolve(dialog.returnValue === 'done')
    })
  })
}

let nextId = 0

export function titled(title: string): HTMLDialogElement {
  const id = `dialog-title-${nextId++}`
  return el('dialog', { attrs: { 'aria-labelledby': id } }, el('h2', { id }, title))
}

export interface HouseValues {
  name: string
  style: number
  themeId: string | null
  frequency: Frequency
  subtasks: SubtaskInput[]
}

/** Without a house the dialog builds a new one. `submit` may throw a ChangeError. */
export function houseDialog(
  city: City,
  world: World,
  house: House | null,
  submit: (values: HouseValues) => void,
): Promise<boolean> {
  const dialog = titled(house ? 'Edit house' : 'Build a house')
  const name = nameField('Name', house?.name ?? '')
  const theme = themeField(city.themes, house ? house.themeId : (city.themes[0]?.id ?? null))
  const frequency = frequencyField('How often?', 'daily')
  const subtasks = subtasksField([])
  const error = errorText()

  const styles = HOUSE_STYLES[world].map((style, i) => {
    const input = el('input', { type: 'radio', name: 'style', value: String(i), checked: i === (house?.style ?? 0) })
    const image = el('img', { src: houseSprite(i, 0, world).url, width: HOUSE_W, height: HOUSE_H, alt: '' })
    return { input, element: el('label', { className: 'style-option' }, input, image, style.name) }
  })

  const form = el(
    'form',
    {
      noValidate: true,
      onsubmit: (event: SubmitEvent) => {
        event.preventDefault()
        const style = Math.max(0, styles.findIndex((s) => s.input.checked))
        const values = { name: name.input.value, style, themeId: theme.value(), frequency: frequency.value(), subtasks: subtasks.value() }
        const ok = error.attempt(() => submit(values))
        if (ok) dialog.close('done')
        else name.input.focus()
      },
    },
    name.element,
    el('fieldset', { className: 'styles' }, el('legend', {}, 'Style'), ...styles.map((s) => s.element)),
    theme.element,
  )
  if (!house) {
    form.append(
      frequency.element,
      subtasks.element,
      el('p', { className: 'hint' }, 'The house starts with one task of the same name. You can add more tasks later.'),
    )
  }
  form.append(
    error.element,
    el(
      'div',
      { className: 'actions' },
      el('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel'),
      el('button', { type: 'submit', className: 'primary' }, house ? 'Save' : 'Build'),
    ),
  )
  dialog.append(form)
  return show(dialog)
}

export function confirmDialog(title: string, message: string, action: string): Promise<boolean> {
  const dialog = titled(title)
  dialog.append(
    el('p', {}, message),
    el(
      'div',
      { className: 'actions' },
      el('button', { type: 'button', onclick: () => dialog.close() }, 'Cancel'),
      el('button', { type: 'button', className: 'danger', onclick: () => dialog.close('done') }, action),
    ),
  )
  return show(dialog)
}
