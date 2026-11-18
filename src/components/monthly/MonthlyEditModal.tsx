import { useState } from 'react'
import { X, AlertCircle } from 'lucide-react'
import type { MonthlyItemUsage } from '../../lib/monthly/types'
import { updateItemMonthlyLimits } from '../../lib/data/monthlyRecap'

interface MonthlyEditModalProps {
  item: MonthlyItemUsage
  onClose: () => void
  onSaved: () => void
}

export function MonthlyEditModal({ item, onClose, onSaved }: MonthlyEditModalProps) {
  const [limit, setLimit] = useState(
    item.monthlyUsageLimit !== null ? String(item.monthlyUsageLimit) : ''
  )
  const [threshold, setThreshold] = useState(
    item.monthlyWarningThreshold !== null ? String(item.monthlyWarningThreshold) : ''
  )
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)

    const res = await updateItemMonthlyLimits(item.itemId, {
      monthlyUsageLimit: limit,
      monthlyWarningThreshold: threshold,
    })

    setIsSubmitting(false)
    if (!res.success) {
      setError(res.error || 'Terjadi kesalahan saat menyimpan')
      return
    }

    onSaved()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-coffee-950/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-neutral-200">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
          <div>
            <h3 className="text-base font-semibold text-coffee-950">Atur Batas Bulanan</h3>
            <p className="text-xs text-coffee-700">{item.itemName} ({item.unitSymbol})</p>
          </div>
          <button type="button" onClick={onClose} className="text-coffee-600 hover:text-coffee-950">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-xs text-status-red border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-coffee-800">
              Batas Pemakaian Bulanan ({item.unitSymbol})
            </label>
            <input
              type="number"
              step="any"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              placeholder="Kosongkan jika tidak ada batas"
              className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-coffee-950 focus:border-coffee-700 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-coffee-800">
              Ambang Peringatan ({item.unitSymbol})
            </label>
            <input
              type="number"
              step="any"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="Harus ≤ batas pemakaian"
              className="mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm text-coffee-950 focus:border-coffee-700 focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-coffee-800 hover:bg-neutral-100"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-coffee-800 px-4 py-2 text-xs font-semibold text-cream-50 hover:bg-coffee-900 disabled:opacity-50"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Batas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
