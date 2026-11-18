import { describe, expect, it } from 'vitest'
import { importDbMessage, nextStateAfterSave, TECHNICAL_DB_MESSAGE } from './importOutcome'

describe('nextStateAfterSave', () => {
  it('should finish when every sheet is saved', () => {
    const next = nextStateAfterSave({ saved: [{ dataset: 'kategori', count: 2 }, { dataset: 'item', count: 3 }], failure: null })
    expect(next).toEqual({ step: 'selesai', summary: '2 kategori, 3 item' })
  })
  it('should keep the preview when nothing was saved', () => {
    const next = nextStateAfterSave({ saved: [], failure: { dataset: 'kategori', message: 'Gagal.' } })
    expect(next).toEqual({ step: 'pratinjau', error: 'Kategori gagal disimpan: Gagal.' })
  })
  it('should go back to file selection after a partial save and name saved and failed sheets', () => {
    const next = nextStateAfterSave({
      saved: [{ dataset: 'kategori', count: 2 }],
      failure: { dataset: 'vendor', message: 'Gagal.' },
    })
    expect(next.step).toBe('pilih')
    if (next.step !== 'pilih') return
    expect(next.error).toContain('Vendor gagal disimpan')
    expect(next.error).toContain('Sudah tersimpan: 2 kategori')
    expect(next.error).toContain('Unggah file yang sama lagi')
  })
})

describe('importDbMessage', () => {
  it('should hide technical database text', () => {
    const raw = 'insert or update on table "items" violates foreign key constraint'
    expect(importDbMessage({ message: raw }, 'x')).toBe(TECHNICAL_DB_MESSAGE)
    expect(importDbMessage({ message: 'column "x" does not exist' }, 'x')).toBe(TECHNICAL_DB_MESSAGE)
    expect(importDbMessage({ message: 'relation "x" missing SQLSTATE 42P01' }, 'x')).toBe(TECHNICAL_DB_MESSAGE)
  })
  it('should keep friendly mapped messages and fall back when empty', () => {
    expect(importDbMessage({ code: '23505', message: 'duplicate key value violates unique constraint' }, 'x')).toBe(
      'Data yang sama sudah ada. Gunakan nama atau kode yang lain.',
    )
    expect(importDbMessage({}, 'Gagal menyimpan vendor.')).toBe('Gagal menyimpan vendor.')
  })
})
