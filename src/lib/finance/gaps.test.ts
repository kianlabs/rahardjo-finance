import { describe, expect, it } from 'vitest'

import { financeListEmpty } from './gaps'

describe('financeListEmpty', () => {
  it('menjelaskan daftar kosong tanpa angka, kategori bawaan, atau rupiah fiktif', () => {
    for (const state of Object.values(financeListEmpty)) {
      const text = `${state.title} ${state.detail}`
      expect(text).not.toMatch(/\d/)
      expect(text).not.toMatch(/rp/i)
      expect(text).not.toMatch(/oktober/i)
      expect(text).not.toMatch(/simulasi/i)
    }
  })

  it('menyatakan anggaran sebagai rencana dan pembelian bukan HPP', () => {
    expect(financeListEmpty.budgetLines.detail).toMatch(/rencana/i)
    expect(financeListEmpty.budgetLines.detail).toMatch(/bukan pengeluaran/i)
    expect(financeListEmpty.purchases.detail).toMatch(/bukan HPP/i)
    expect(financeListEmpty.purchases.detail).toMatch(/tidak menambah stok/i)
    expect(financeListEmpty.expenseCategories.detail).toMatch(/tidak ada kategori bawaan/i)
  })
})
