import { useState } from 'react'
import {
  AlertCircle,
  Banknote,
  CheckCircle,
  CreditCard,
  DollarSign,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { setShiftRevenue } from '../../lib/data/shiftReports'
import { formatRupiah } from '../../lib/daily/revenue'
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
    <div className="bg-gradient-to-br from-cream-50 to-cream-100/70 p-4 sm:p-5 rounded-2xl border border-cream-200 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coffee-800 text-cream-50 text-xs font-bold">
            4
          </span>
          <h3 className="text-sm font-bold text-coffee-950">Setoran Omzet Kasir</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-full bg-cream-100 text-coffee-800 font-medium border border-cream-200">
          <Lock className="w-3.5 h-3.5 text-coffee-600" />
          Akses Khusus Admin
        </span>
      </div>
      <div className="flex items-center gap-2.5 text-xs text-coffee-800 bg-white/80 p-3.5 rounded-xl border border-cream-200">
        <ShieldCheck className="w-4 h-4 shrink-0 text-coffee-700" />
        <span>
          Data setoran omzet telah diamankan dalam sistem. Sesuai SOP kedai, laporan keuangan &amp; omzet hanya dapat ditinjau oleh Admin/Owner.
        </span>
      </div>
    </div>
  )
}

function cleanDigits(val: string): number {
  const digits = val.replace(/\D/g, '')
  return digits ? parseInt(digits, 10) : 0
}

function formatDigitsWithDots(val: string): string {
  const num = cleanDigits(val)
  return num > 0 ? num.toLocaleString('id-ID') : ''
}

export function ShiftRevenueCard({
  reportId,
  isDraft,
  isOwner,
  revenueEntered,
  onRevenueSaved,
}: ShiftRevenueCardProps) {
  const [cashRaw, setCashRaw] = useState('')
  const [nonCashRaw, setNonCashRaw] = useState('')
  const [directTotalRaw, setDirectTotalRaw] = useState('')
  const [isDirectMode, setIsDirectMode] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  if (!isDraft || !isOwner) return <RevenueLockedNotice />

  const cashAmount = cleanDigits(cashRaw)
  const nonCashAmount = cleanDigits(nonCashRaw)
  const calculatedTotal = cashAmount + nonCashAmount
  const directTotalAmount = cleanDigits(directTotalRaw)

  const activeTotal = isDirectMode ? directTotalAmount : calculatedTotal

  const handleCashChange = (val: string) => {
    setCashRaw(formatDigitsWithDots(val))
    if (error) setError(null)
    if (successMsg) setSuccessMsg(null)
  }

  const handleNonCashChange = (val: string) => {
    setNonCashRaw(formatDigitsWithDots(val))
    if (error) setError(null)
    if (successMsg) setSuccessMsg(null)
  }

  const handleDirectChange = (val: string) => {
    setDirectTotalRaw(formatDigitsWithDots(val))
    if (error) setError(null)
    if (successMsg) setSuccessMsg(null)
  }

  const handleSave = async () => {
    if (!reportId) return
    setError(null)
    setSuccessMsg(null)

    if (activeTotal <= 0) {
      setError('Nominal omzet harus lebih besar dari Rp 0')
      return
    }

    // Validate using parseRevenueInput for integrity
    const parsed = parseRevenueInput(activeTotal.toString())
    if (!parsed.isValid || parsed.value === undefined) {
      setError(parsed.error ?? 'Nominal omzet tidak valid')
      return
    }

    setIsSaving(true)
    const res = await setShiftRevenue(reportId, parsed.value)
    setIsSaving(false)
    if (res.error) {
      toast.error(res.error)
      return setError(res.error)
    }

    setCashRaw('')
    setNonCashRaw('')
    setDirectTotalRaw('')
    const msg = `Setoran omzet ${formatRupiah(parsed.value)} berhasil disimpan!`
    setSuccessMsg(msg)
    toast.success(msg)
    onRevenueSaved()
  }

  return (
    <div className="bg-gradient-to-br from-cream-50 via-white to-cream-100/60 p-4 sm:p-5 rounded-2xl border border-cream-200 shadow-xs space-y-4">
      {/* Header & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-cream-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coffee-800 text-cream-50 text-xs font-bold shadow-xs">
            4
          </span>
          <div>
            <h3 className="text-sm font-bold text-coffee-950">Input Setoran Omzet Kasir</h3>
            <p className="text-[11px] text-coffee-600">
              Catat uang tunai fisik di laci kasir dan total transaksi non-tunai (QRIS &amp; EDC)
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full font-semibold border ${
            revenueEntered
              ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
              : 'bg-amber-100 text-amber-800 border-amber-300'
          }`}
        >
          {revenueEntered ? (
            <>
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              Omzet Sudah Tersimpan
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
              Omzet Belum Diisi
            </>
          )}
        </span>
      </div>

      {/* Mode toggle */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-coffee-800">Metode Input Omzet:</span>
        <button
          type="button"
          onClick={() => {
            setIsDirectMode(!isDirectMode)
            setError(null)
          }}
          className="text-[11px] font-semibold text-coffee-800 underline hover:text-coffee-950 transition-colors"
        >
          {isDirectMode ? '← Gunakan Rincian Tunai & Non-Tunai' : 'Input Langsung Total dari POS →'}
        </button>
      </div>

      {isDirectMode ? (
        /* Direct Input Mode */
        <div className="space-y-2">
          <label htmlFor="direct-omzet" className="text-xs font-semibold text-coffee-900 flex items-center gap-1.5">
            <DollarSign className="w-3.5 h-3.5 text-coffee-700" />
            Total Omzet Penjualan (Sesuai Laporan POS)
          </label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-xs font-bold text-coffee-600">
              Rp
            </span>
            <input
              id="direct-omzet"
              type="text"
              inputMode="numeric"
              value={directTotalRaw}
              onChange={(e) => handleDirectChange(e.target.value)}
              placeholder="Contoh: 1.500.000"
              className="w-full text-base sm:text-lg font-bold pl-11 pr-4 min-h-[48px] bg-white rounded-xl border border-cream-300 text-coffee-950 placeholder:text-coffee-400 focus:outline-none focus:ring-2 focus:ring-coffee-700 shadow-xs"
            />
          </div>
        </div>
      ) : (
        /* Split Input: Tunai & Non-Tunai */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {/* Uang Tunai */}
          <div className="space-y-1.5 p-3.5 bg-white rounded-xl border border-cream-200 shadow-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="omzet-cash" className="text-xs font-bold text-coffee-900 flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-emerald-600" />
                Uang Tunai (Laci Kasir)
              </label>
              <span className="text-[10px] text-coffee-500 font-medium">Uang Kertas &amp; Koin</span>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-coffee-600">
                Rp
              </span>
              <input
                id="omzet-cash"
                type="text"
                inputMode="numeric"
                value={cashRaw}
                onChange={(e) => handleCashChange(e.target.value)}
                placeholder="0"
                className="w-full text-base sm:text-lg font-bold pl-10 pr-3 min-h-[48px] bg-cream-50/50 rounded-xl border border-cream-300 text-coffee-950 placeholder:text-coffee-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-coffee-700"
              />
            </div>
            <p className="text-[10px] text-coffee-600">Fisik kas kecil / cash hasil penjualan</p>
          </div>

          {/* Non-Tunai QRIS / EDC */}
          <div className="space-y-1.5 p-3.5 bg-white rounded-xl border border-cream-200 shadow-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="omzet-non-cash" className="text-xs font-bold text-coffee-900 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-indigo-600" />
                Non-Tunai (QRIS &amp; EDC)
              </label>
              <span className="text-[10px] text-coffee-500 font-medium">Digital &amp; Debit</span>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-coffee-600">
                Rp
              </span>
              <input
                id="omzet-non-cash"
                type="text"
                inputMode="numeric"
                value={nonCashRaw}
                onChange={(e) => handleNonCashChange(e.target.value)}
                placeholder="0"
                className="w-full text-base sm:text-lg font-bold pl-10 pr-3 min-h-[48px] bg-cream-50/50 rounded-xl border border-cream-300 text-coffee-950 placeholder:text-coffee-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-coffee-700"
              />
            </div>
            <p className="text-[10px] text-coffee-600">Total settlement QRIS, kartu debit &amp; transfer</p>
          </div>
        </div>
      )}

      {/* Live Total Display & Save Button */}
      <div className="p-4 rounded-xl bg-coffee-900 text-cream-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
        <div>
          <span className="text-[11px] font-medium text-cream-200 uppercase tracking-wider block">
            Total Setoran Omzet Shift
          </span>
          <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-0.5">
            {formatRupiah(activeTotal)}
          </div>
          {!isDirectMode && (cashAmount > 0 || nonCashAmount > 0) && (
            <div className="text-[11px] text-cream-300 flex items-center gap-1 mt-0.5">
              <span>Tunai: {formatRupiah(cashAmount)}</span>
              <span>+</span>
              <span>Non-Tunai: {formatRupiah(nonCashAmount)}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving || activeTotal <= 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 text-coffee-950 text-xs sm:text-sm font-bold hover:bg-amber-400 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {revenueEntered ? 'Perbarui Setoran Omzet' : 'Simpan Setoran Omzet'}
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}
    </div>
  )
}
