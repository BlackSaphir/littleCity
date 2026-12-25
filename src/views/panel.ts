import { type City, type House, MAX_TASKS, type Task, type TaskInput } from '../model'
import { isDone, isSubtaskDone, progress } from '../periods'
import { el } from './dom'
import { frequencyField, nameField, subtasksField, themeField } from './fields'
import { createInlineEditor, focusByKey, redraw } from './inline-editor'

export interface PanelView {
  element: HTMLElement
  update(city: City, houseId: string | null, now: Date): void
  focus(): void
  /** Focuses a button by its key; needed after dialogs, because drawing the panel replaces its buttons. */
  focusKey(key: string): void
}

/** Task changes may throw a ChangeError, which is shown in the form. */
export interface PanelActions {
  close(): void
  assignTheme(houseId: string, themeId: string | null): void
  editHouse(house: House): void
  deleteHouse(house: House): void
  addTask(houseId: string, input: TaskInput): void
  editTask(houseId: string, taskId: string, input: TaskInput): void
  deleteTask(houseId: string, taskId: string): void
  setTaskDone(houseId: string, taskId: string, done: boolean): void
  setSubtaskDone(houseId: string, taskId: string, subtaskId: string, done: boolean): void
}

const NEW_TASK = 'new'

export function createPanelView(actions: PanelActions): PanelView {
  const title = el('h2', { id: 'panel-title', tabIndex: -1 })
  const close = el('button', { type: 'button', className: 'close', onclick: actions.close, attrs: { 'aria-label': 'Close' } }, '×')
  const body = el('div', { className: 'panel-body' })
  const element = el(
    'aside',
    { className: 'panel', hidden: true, attrs: { 'aria-labelledby': 'panel-title' } },
    el('header', {}, title, close),
    body,
  )

  let current: { city: City; house: House; now: Date } | null = null
  const focusKey = (key: string) => focusByKey(body, title, key)
  const editor = createInlineEditor(render, focusKey)

  function render(): void {
    if (!current) return
    const { city, house, now } = current
    title.textContent = house.name
    const theme = themeField(city.themes, house.themeId, (themeId) => actions.assignTheme(house.id, themeId))
    redraw(
      body,
      title,
      theme.element,
      el('ul', { className: 'tasks' }, ...house.tasks.map((task) => taskRow(house, task, now))),
      addTaskArea(house),
      el(
        'div',
        { className: 'actions' },
        el('button', { type: 'button', data: { key: 'edit-house' }, onclick: () => actions.editHouse(house) }, 'Edit house'),
        el('button', { type: 'button', className: 'danger', data: { key: 'delete-house' }, onclick: () => actions.deleteHouse(house) }, 'Delete house'),
      ),
    )
  }

  function taskRow(house: House, task: Task, now: Date): HTMLElement {
    const form = editor.form(task.id)
    if (form) return el('li', {}, form)
    const checkbox = el('input', {
      type: 'checkbox',
      checked: isDone(task, now),
      indeterminate: progress(task, now) > 0 && !isDone(task, now),
      data: { key: `done-${task.id}` },
      onchange: () => actions.setTaskDone(house.id, task.id, checkbox.checked),
    })
    const row = el(
      'li',
      {},
      el('label', { className: 'task-name' }, checkbox, el('span', {}, task.name)),
      el('span', { className: 'frequency' }, task.frequency),
      el(
        'button',
        {
          type: 'button',
          className: 'small',
          data: { key: `edit-${task.id}` },
          onclick: () => openForm(house, task),
          attrs: { 'aria-label': `Edit task ${task.name}` },
        },
        'Edit',
      ),
    )
    if (task.subtasks.length > 0) row.append(subtaskList(house, task, now))
    return row
  }

  function subtaskList(house: House, task: Task, now: Date): HTMLElement {
    const rows = task.subtasks.map((subtask) => {
      const checkbox = el('input', {
        type: 'checkbox',
        checked: isSubtaskDone(task, subtask, now),
        data: { key: `done-${task.id}-${subtask.id}` },
        onchange: () => actions.setSubtaskDone(house.id, task.id, subtask.id, checkbox.checked),
      })
      return el('li', {}, el('label', { className: 'task-name' }, checkbox, el('span', {}, subtask.name)))
    })
    return el('ul', { className: 'subtasks', attrs: { 'aria-label': `Subtasks of ${task.name}` } }, ...rows)
  }

  function addTaskArea(house: House): HTMLElement {
    const form = editor.form(NEW_TASK)
    if (form) return form
    if (house.tasks.length >= MAX_TASKS) {
      return el('p', { className: 'hint' }, `This house has ${MAX_TASKS} tasks, which is the most it can hold.`)
    }
    return el('button', { type: 'button', className: 'add', data: { key: 'add-task' }, onclick: () => openForm(house, null) }, '+ Add task')
  }

  function openForm(house: House, task: Task | null): void {
    const name = nameField(task ? 'Task' : 'New task', task?.name ?? '')
    const frequency = frequencyField('How often?', task?.frequency ?? 'daily')
    const subtasks = subtasksField(task?.subtasks ?? [])
    const values = () => ({ name: name.input.value, frequency: frequency.value(), subtasks: subtasks.value() })
    editor.edit({
      key: task?.id ?? NEW_TASK,
      returnKey: task ? `edit-${task.id}` : 'add-task',
      fields: [name.element, frequency.element, subtasks.element],
      input: name.input,
      submitLabel: task ? 'Save' : 'Add',
      submit: () => (task ? actions.editTask(house.id, task.id, values()) : actions.addTask(house.id, values())),
      remove: task
        ? {
            disabledReason: house.tasks.length === 1 ? 'A house needs at least one task' : '',
            run: () => actions.deleteTask(house.id, task.id),
          }
        : undefined,
    })
  }

  return {
    element,

    update(city, houseId, now) {
      const house = city.houses.find((h) => h.id === houseId)
      const sameHouse = house !== undefined && house.id === current?.house.id
      const key = editor.key()
      const taskGone = key !== null && key !== NEW_TASK && !house?.tasks.some((t) => t.id === key)
      if (!sameHouse || taskGone) editor.reset()
      element.hidden = !house
      current = house ? { city, house, now } : null
      render()
      if (!sameHouse) element.scrollTop = 0
    },

    focus() {
      title.focus()
    },

    focusKey(key) {
      if (current) focusKey(key)
    },
  }
}
