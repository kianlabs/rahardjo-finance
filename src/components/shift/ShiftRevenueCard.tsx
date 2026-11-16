import { useState, type ChangeEvent } from 'react'
import { AlertCircle, CheckCircle, Loader2, Lock, Save } from 'lucide-react'
import { setShiftRevenue } from '../../lib/data/shiftReports'
import { parseRevenueInput } from '../../lib/shift/calc'

interface ShiftRevenueCardProps {
  reportId?: string
  isDraft: boolean
  isOwner: boolean
  revenueEntered: boolean
  onRevenueSaved: () => void
}

function RevenueLockedNotice() {
  return (
    <div className="bg-cream-50 p-4 rounded-xl border border-cream-200">
      <h3 className="text-xs font-semibold text-coffee-950 mb-2">Omzet Shift</h3>
      <div className="flex items-center gap-2 text-xs text-coffee-700 bg-cream-100/70 p-3 rounded-lg border border-cream-200">
        <Lock className="w-4 h-4 shrink-0 text-coffee-600" />
        <span>Omzet hanya dapat dilihat Admin.</span>
      </div>
    </div>
  )
}

export function ShiftRevenueCard({
  reportId,
  isDraft,
  isOwner,
  revenueEntered,
  onRevenueSaved,
}: ShiftRevenueCardProps) {
  const [rawAmount, setRawAmount] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  if (!isDraft || !isOwner) return <RevenueLockedNotice />

  const handleSave = async () => {
    if (!reportId) return
    setError(null)
    setSuccessMsg(null)
    const parsed = parseRevenueInput(rawAmount)
    if (!parsed.isValid || parsed.value === undefined) {
      setError(parsed.error ?? 'Nominal omzet tidak valid')
      return
    }
    setIsSaving(true)
    const res = await setShiftRevenue(reportId, parsed.value)
    setIsSaving(false)
    if (res.error) return setError(res.error)
    setRawAmount('')
    setSuccessMsg('Omzet tersimpan.')
    onRevenueSaved()
  }

  return (
    <div className="bg-cream-50 p-4 rounded-xl border border-cream-200 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-coffee-950">Omzet Shift</h3>
        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] rounded-md font-medium ${
          revenueEntered ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
        }`}>
          {revenueEntered ? <CheckCircle className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
          {revenueEntered ? 'Omzet sudah diisi' : 'Omzet belum diisi'}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="text"
          value={rawAmount}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            setRawAmount(e.target.value)
            if (error) setError(null)
            if (successMsg) setSuccessMsg(null)
          }}
          placeholder="Contoh: 1.250.000 atau 1250000"
          className="flex-1 text-xs px-3 py-2 rounded-lg border border-cream-300 bg-white text-coffee-950 placeholder:text-coffee-600/50 focus:outline-none focus:ring-1 focus:ring-coffee-700"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-coffee-800 text-cream-50 text-xs font-semibold hover:bg-coffee-950 transition-colors disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Simpan omzet
        </button>
      </div>

      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
      {successMsg && <p className="text-xs text-emerald-700 font-medium">{successMsg}</p>}
    </div>
  )
}
