import { useState, type ChangeEvent } from 'react'
import { setShiftRevenue } from '../../lib/data/shiftReports'
import { parseRevenueInput } from '../../lib/shift/calc'

export function useShiftRevenueForm(reportId: string | undefined, onRevenueSaved: () => void) {
  const [rawAmount, setRawAmount] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleAmountChange = (e: ChangeEvent<HTMLInputElement>) => {
    setRawAmount(e.target.value)
    if (error) setError(null)
    if (successMsg) setSuccessMsg(null)
  }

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

  return { rawAmount, isSaving, error, successMsg, handleAmountChange, handleSave }
}
