import { useEffect, useState, type FormEvent } from 'react'

import { Card } from '../components/common/Card'
import {
  createBudgetLine,
  listBudgetLines,
  listExpenseCategories,
  type BudgetLineRow,
  type ExpenseCategoryRow,
} from '../lib/finance/api'
import { formatRupiah } from '../lib/finance/money'
import { budgetLineInputSchema } from '../lib/finance/schema'
import { buttonClass, currentYearMonth, inputClass } from '../lib/finance/presentation'
import { EmptyList, Field, FormError } from '../lib/finance/ui'
import { formatMonthIndonesian } from '../lib/monthly/dateUtils'

export function BudgetPage() {
  const [yearMonth, setYearMonth] = useState(currentYearMonth)
  const [categories, setCategories] = useState<ExpenseCategoryRow[]>([])
  const [lines, setLines] = useState<BudgetLineRow[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [plannedAmount, setPlannedAmount] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const activeCategories = categories.filter((category) => category.isActive)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      const [categoryResult, lineResult] = await Promise.all([
        listExpenseCategories(),
        listBudgetLines(yearMonth),
      ])
      if (cancelled) return
      setCategories(categoryResult.data ?? [])
      setLines(lineResult.data ?? [])
      setError(categoryResult.error || lineResult.error)
      setIsLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [yearMonth, reloadKey])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = budgetLineInputSchema.safeParse({
      periodMonth: yearMonth,
      categoryId,
      plannedAmount: Number(plannedAmount),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Baris anggaran tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createBudgetLine(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setPlannedAmount('')
    setError(null)
    setReloadKey((value) => value + 1)
  }

  return (
    <div className="space-y-6">
      <Card title="Rencana anggaran" subtitle="Anggaran adalah rencana, bukan pengeluaran">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <Field label="Bulan">
            <input
              type="month"
              value={yearMonth}
              onChange={(event) => setYearMonth(event.target.value)}
              className={inputClass}
            />
          </Field>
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
          <Field label="Jumlah rencana">
            <input
              inputMode="decimal"
              value={plannedAmount}
              onChange={(event) => setPlannedAmount(event.target.value)}
              className={inputClass}
              placeholder="0"
            />
          </Field>
          <button type="submit" className={buttonClass} disabled={isSaving || activeCategories.length === 0}>
            Simpan rencana
          </button>
        </form>
        <div className="mt-3">
          <FormError message={error} />
        </div>
        {activeCategories.length === 0 && !isLoading && (
          <p className="mt-3 text-xs text-coffee-600">
            Belum ada kategori aktif. Tambahkan kategori di halaman Pengeluaran sebelum membuat rencana.
          </p>
        )}
      </Card>

      <Card
        title={
          lines.length === 0
            ? `Realisasi ${formatMonthIndonesian(yearMonth)}`
            : `Realisasi ${formatMonthIndonesian(yearMonth)} — ${formatRupiah(
                lines.reduce((sum, line) => sum + line.actualAmount, 0),
              )} dari ${formatRupiah(lines.reduce((sum, line) => sum + line.plannedAmount, 0))} terpakai`
        }
        subtitle="Sisa = rencana − pengeluaran kategori yang sama"
      >
        {isLoading ? (
          <p className="text-xs text-coffee-600">Memuat anggaran...</p>
        ) : lines.length === 0 ? (
          <EmptyList list="budgetLines" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-[11px] font-semibold uppercase tracking-wider text-coffee-700">
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3 text-right">Rencana</th>
                  <th className="py-2 pr-3 text-right">Aktual</th>
                  <th className="py-2 text-right">Sisa</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.id} className="border-b border-neutral-200 text-coffee-900">
                    <td className="py-2 pr-3">{line.categoryName}</td>
                    <td className="py-2 pr-3 text-right">{formatRupiah(line.plannedAmount)}</td>
                    <td className="py-2 pr-3 text-right">{formatRupiah(line.actualAmount)}</td>
                    <td className={`py-2 text-right ${line.remainingAmount < 0 ? 'text-status-red font-semibold' : ''}`}>
                      {formatRupiah(line.remainingAmount)}
                    </td>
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
