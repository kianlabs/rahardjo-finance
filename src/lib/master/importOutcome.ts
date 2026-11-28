import { formatDbError } from './helpers'
import { DATASET_LABEL, type ImportDataset } from './importTypes'

export interface ImportSaveOutcome {
  /** Sheets that were written, in order. */
  saved: { dataset: ImportDataset; count: number }[]
  /** The first sheet that failed; later sheets are not attempted. */
  failure: { dataset: ImportDataset; message: string } | null
}

export type NextStateAfterSave =
  | { step: 'selesai'; summary: string }
  | { step: 'pratinjau'; error: string }
  | { step: 'pilih'; error: string }

export const TECHNICAL_DB_MESSAGE = 'Database menolak data ini. Periksa isi file lalu coba lagi.'
const TECHNICAL_PATTERN = /violates|constraint|relation|sqlstate|column/i

/** Maps a database error to a message that is safe to show: never raw technical text. */
export function importDbMessage(error: { message?: string; code?: string }, fallback: string): string {
  const message = formatDbError(error, fallback)
  return TECHNICAL_PATTERN.test(message) ? TECHNICAL_DB_MESSAGE : message
}

export function describeSaved(saved: ImportSaveOutcome['saved']): string {
  return saved.map((s) => `${s.count} ${DATASET_LABEL[s.dataset].toLowerCase()}`).join(', ')
}

/**
 * Decides what the dialog does after a save attempt. After a partial save the old plan must be
 * dropped: retrying it would insert the saved rows again (vendors have no unique key).
 */
export function nextStateAfterSave(outcome: ImportSaveOutcome): NextStateAfterSave {
  const done = describeSaved(outcome.saved)
  const { failure } = outcome
  if (!failure) return { step: 'selesai', summary: done }
  const failed = `${DATASET_LABEL[failure.dataset]} gagal disimpan: ${failure.message}`
  if (outcome.saved.length === 0) return { step: 'pratinjau', error: failed }
  return {
    step: 'pilih',
    error: `${failed} Sudah tersimpan: ${done}. Unggah file yang sama lagi untuk melanjutkan; baris yang sudah tersimpan akan tampil sebagai "sudah ada".`,
  }
}
