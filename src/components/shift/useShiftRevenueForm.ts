import { useState } from 'react'
import { toast } from 'sonner'
import { formatRupiah } from '@/lib/daily/revenue'
import { setShiftRevenue } from '@/lib/data/shiftReports'
import { parseRevenueInput } from '@/lib/shift/calc'

function cleanDigits(val: string): number {
  const digits = val.replace(/\D/g, '')
  return digits ? parseInt(digits, 10) : 0
}

function formatDigitsWithDots(val: string): string {
  const num = cleanDigits(val)
  return num > 0 ? num.toLocaleString('id-ID') : ''
}

export function useShiftRevenueForm(reportId: string | undefined, onRevenueSaved: () => void) {
  const [cashRaw, setCashRaw] = useState('')
  const [nonCashRaw, setNonCashRaw] = useState('')
  const [directTotalRaw, setDirectTotalRaw] = useState('')
  const [isDirectMode, setIsDirectMode] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const cashAmount = cleanDigits(cashRaw)
  const nonCashAmount = cleanDigits(nonCashRaw)
  const activeTotal = isDirectMode ? cleanDigits(directTotalRaw) : cashAmount + nonCashAmount

  const withReset = (setter: (v: string) => void) => (val: string) => {
    setter(formatDigitsWithDots(val))
    if (error) setError(null)
    if (successMsg) setSuccessMsg(null)
  }

  const changeMode = (direct: boolean) => {
    setIsDirectMode(direct)
    setError(null)
  }

  const handleSave = async () => {
    if (!reportId) return
    setError(null)
    setSuccessMsg(null)
    if (activeTotal <= 0) {
      setError('Nominal omzet harus lebih besar dari Rp 0')
      return
    }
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
      setError(res.error)
      return
    }
    setCashRaw('')
    setNonCashRaw('')
    setDirectTotalRaw('')
    const msg = `Setoran omzet ${formatRupiah(parsed.value)} berhasil disimpan.`
    setSuccessMsg(msg)
    toast.success(msg)
    onRevenueSaved()
  }

  return {
    cashRaw,
    nonCashRaw,
    directTotalRaw,
    cashAmount,
    nonCashAmount,
    activeTotal,
    isDirectMode,
    isSaving,
    error,
    successMsg,
    changeMode,
    handleCashChange: withReset(setCashRaw),
    handleNonCashChange: withReset(setNonCashRaw),
    handleDirectChange: withReset(setDirectTotalRaw),
    handleSave,
  }
}
