import { describe, expect, it } from 'vitest'
import { financeViewSections } from './view'

describe('financeViewSections (G7)', () => {
  it('tampilan HPP hanya menampilkan kartu analisis, bukan tabel laba rugi', () => {
    expect(financeViewSections('hpp')).toEqual({
      showToolbar: false,
      showPnlTable: false,
      showHppCards: true,
      showRateSettings: false,
    })
  })

  it('tampilan Laba Rugi menampilkan tabel + toolbar + pengaturan tarif, bukan kartu HPP', () => {
    expect(financeViewSections('pnl')).toEqual({
      showToolbar: true,
      showPnlTable: true,
      showHppCards: false,
      showRateSettings: true,
    })
  })

  it('kedua tampilan tidak pernah menampilkan bagian yang sama persis', () => {
    const hpp = financeViewSections('hpp')
    const pnl = financeViewSections('pnl')
    expect(hpp).not.toEqual(pnl)
  })
})
