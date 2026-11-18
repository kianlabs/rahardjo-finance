import { useEffect, useState, type FormEvent } from 'react'

import { Card } from '../components/common/Card'
import {
  createExpense,
  createExpenseCategory,
  listExpenseCategories,
  listExpenses,
  setExpenseCategoryActive,
  type ExpenseCategoryRow,
  type ExpenseRow,
} from '../lib/finance/api'
import { formatRupiah } from '../lib/finance/money'
import { expenseCategoryInputSchema, expenseInputSchema } from '../lib/finance/schema'
import { buttonClass, inputClass, secondaryButtonClass, todayIsoDate } from '../lib/finance/presentation'
import { EmptyList, Field, FormError } from '../lib/finance/ui'

export function ExpensePage() {
  const [categories, setCategories] = useState<ExpenseCategoryRow[]>([])
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [categoryName, setCategoryName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [expenseDate, setExpenseDate] = useState(todayIsoDate)
  const [amount, setAmount] = useState('')
  const [paymentReference, setPaymentReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const activeCategories = categories.filter((category) => category.isActive)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      const [categoryResult, expenseResult] = await Promise.all([listExpenseCategories(), listExpenses()])
      if (cancelled) return
      setCategories(categoryResult.data ?? [])
      setExpenses(expenseResult.data ?? [])
      setError(categoryResult.error || expenseResult.error)
      setIsLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function handleCategory(event: FormEvent) {
    event.preventDefault()
    const parsed = expenseCategoryInputSchema.safeParse({ name: categoryName })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Kategori tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createExpenseCategory(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setCategoryName('')
    setError(null)
    setReloadKey((value) => value + 1)
  }

  async function handleExpense(event: FormEvent) {
    event.preventDefault()
    const parsed = expenseInputSchema.safeParse({
      categoryId,
      expenseDate,
      amount: Number(amount),
      paymentReference,
      notes,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Pengeluaran tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createExpense(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setAmount('')
    setPaymentReference('')
    setNotes('')
    setError(null)
    setReloadKey((value) => value + 1)
  }

  async function toggleCategory(category: ExpenseCategoryRow) {
    const result = await setExpenseCategoryActive(category.id, !category.isActive)
    if (!result.success) {
      setError(result.error)
      return
    }
    setReloadKey((value) => value + 1)
  }

  return (
    <div className="space-y-6">
      <FormError message={error} />
      <Card title="Kategori pengeluaran" subtitle="Master data admin. Kategori yang tidak dipakai dinonaktifkan, tidak dihapus.">
        <form onSubmit={handleCategory} className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1">
            <Field label="Nama kategori">
              <input
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          <button type="submit" className={buttonClass} disabled={isSaving}>
            Tambah kategori
          </button>
        </form>
        <div className="mt-4">
          {isLoading ? (
            <p className="text-xs text-coffee-600">Memuat kategori...</p>
          ) : categories.length === 0 ? (
            <EmptyList list="expenseCategories" />
          ) : (
            <ul className="divide-y divide-neutral-200 text-xs">
              {categories.map((category) => (
                <li key={category.id} className="flex items-center justify-between gap-3 py-2">
                  <span className={category.isActive ? 'text-coffee-950' : 'text-coffee-600'}>
                    {category.name}
                    {!category.isActive && ' · nonaktif'}
                  </span>
                  <button type="button" className={secondaryButtonClass} onClick={() => toggleCategory(category)}>
                    {category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card title="Catat pengeluaran" subtitle="Bukan pembelian dan bukan HPP">
        <form onSubmit={handleExpense} className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Kategori">
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className={inputClass}>
              <option value="">Pilih kategori</option>
              {activeCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tanggal">
            <input type="date" value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} className={inputClass} />
          </Field>
          <Field label="Jumlah">
            <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className={inputClass} />
          </Field>
          <Field label="Referensi pembayaran">
            <input value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} className={inputClass} />
          </Field>
          <div className="md:col-span-2">
            <Field label="Catatan">
              <input value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} />
            </Field>
          </div>
          <button type="submit" className={buttonClass} disabled={isSaving || activeCategories.length === 0}>
            Simpan pengeluaran
          </button>
        </form>
      </Card>

      <Card title="Daftar pengeluaran">
        {isLoading ? (
          <p className="text-xs text-coffee-600">Memuat pengeluaran...</p>
        ) : expenses.length === 0 ? (
          <EmptyList list="expenses" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-[11px] font-semibold uppercase tracking-wider text-coffee-700">
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3 text-right">Jumlah</th>
                  <th className="py-2">Referensi</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id} className="border-b border-neutral-200 text-coffee-900">
                    <td className="py-2 pr-3">{expense.expenseDate}</td>
                    <td className="py-2 pr-3">{expense.categoryName}</td>
                    <td className="py-2 pr-3 text-right">{formatRupiah(expense.amount)}</td>
                    <td className="py-2">{expense.paymentReference || expense.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
