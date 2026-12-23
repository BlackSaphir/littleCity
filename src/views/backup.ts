import { ChangeError, type City } from '../model'
import { parseCity } from '../storage'
import { show, titled } from './dialogs'
import { el } from './dom'
import { errorText } from './fields'

/** Far more than a full city needs. Keeps the page from reading a huge file picked by mistake. */
const MAX_FILE_SIZE = 1_000_000

export interface BackupActions {
  exportCity(): void
  /** May ask first; resolves to true if the city was replaced. */
  importCity(city: City): Promise<boolean>
}

export function openBackupDialog(actions: BackupActions): Promise<boolean> {
  const dialog = titled('Backup')
  const error = errorText()
  const file = el('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    onchange: async () => {
      const chosen = file.files?.[0]
      if (!chosen) return
      const city = await readCity(chosen)
      // Choosing the same file again must count as a change.
      file.value = ''
      const readable = error.attempt(() => {
        if (!city) throw new ChangeError('This file could not be read as a littleCity backup. Your city was not changed.')
      })
      if (readable && city && (await actions.importCity(city))) dialog.close('done')
    },
  })
  const exportButton = el('button', { type: 'button', onclick: actions.exportCity }, 'Export city')
  const importButton = el(
    'button',
    {
      type: 'button',
      onclick: () => {
        error.attempt(() => {})
        file.click()
      },
    },
    'Import city…',
  )
  dialog.append(
    el('p', {}, 'Export saves your city as a file, to keep as a backup or to move it to another device. Import replaces your city with one from a file.'),
    el('p', { className: 'hint' }, 'Anyone who opens the file can read the names of your houses, tasks and themes.'),
    file,
    error.element,
    el(
      'div',
      { className: 'actions' },
      el('button', { type: 'button', onclick: () => dialog.close() }, 'Close'),
      importButton,
      exportButton,
    ),
  )
  return show(dialog)
}

async function readCity(file: File): Promise<City | null> {
  if (file.size > MAX_FILE_SIZE) return null
  try {
    return parseCity(await file.text())
  } catch {
    return null
  }
}

export function downloadFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = el('a', { href: url, download: name, hidden: true })
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers start the download only after the click has been handled.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
