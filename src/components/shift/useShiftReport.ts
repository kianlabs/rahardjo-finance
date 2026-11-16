import { useEffect, useState } from 'react'
import {
  createShiftReportDraft,
  fetchActiveItems,
  fetchShiftReport,
  fetchShiftReportLines,
  fetchShifts,
  saveShiftReportDraft,
  submitShiftReport,
} from '../../lib/data/shiftReports'
import {
  buildInitialLines,
  calcClosing,
  getTodayLocalDateString,
  validateShiftLines,
  type ActiveItemWithUnit,
  type ShiftLineInput,
  type ShiftReportRow,
  type ShiftRow,
} from '../../lib/shift/calc'

export function useShiftReport(userId: string) {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayLocalDateString())
  const [selectedShiftId, setSelectedShiftId] = useState<string>('')
  const [shifts, setShifts] = useState<ShiftRow[]>([])
  const [activeItems, setActiveItems] = useState<ActiveItemWithUnit[]>([])
  const [report, setReport] = useState<ShiftReportRow | null>(null)
  const [lines, setLines] = useState<ShiftLineInput[]>([])
  const [notes, setNotes] = useState<string>('')
  const [errorsByItem, setErrorsByItem] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [refreshIndex, setRefreshIndex] = useState<number>(0)

  useEffect(() => {
    let active = true
    async function loadMeta() {
      const [shiftsRes, itemsRes] = await Promise.all([fetchShifts(), fetchActiveItems()])
      if (!active) return
      if (shiftsRes.data && shiftsRes.data.length > 0) {
        setShifts(shiftsRes.data)
        setSelectedShiftId((prev) => prev || shiftsRes.data![0].id)
      }
      if (itemsRes.data) setActiveItems(itemsRes.data)
    }
    void loadMeta()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedDate || !selectedShiftId) return
    let active = true
    async function fetchReportData() {
      setIsLoading(true)
      const { data: repData, error: repErr } = await fetchShiftReport(selectedDate, selectedShiftId)
      if (!active) return
      if (repErr) {
        setError(repErr)
        setIsLoading(false)
        return
      }
      setReport(repData)
      setNotes(repData?.notes || '')
      if (repData) {
        const { data: lData } = await fetchShiftReportLines(repData.id)
        if (active) setLines(buildInitialLines(activeItems, repData.id, lData || []))
      } else {
        setLines([])
      }
      setIsLoading(false)
    }
    void fetchReportData()
    return () => { active = false }
  }, [selectedDate, selectedShiftId, activeItems, refreshIndex])

  const handleLineChange = (itemId: string, field: keyof ShiftLineInput, value: number) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.item_id !== itemId) return l
        const updated = { ...l, [field]: value }
        updated.closing_qty = calcClosing(updated)
        return updated
      })
    )
  }

  const handleCreateDraft = async () => {
    if (!userId) {
      setError('ID pengguna tidak valid. Silakan login kembali.')
      return
    }
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)

    const res = await createShiftReportDraft({
      reportDate: selectedDate,
      shiftId: selectedShiftId,
      userId,
      activeItems,
      notes,
    })
    setIsSaving(false)
    if (res.error || !res.data) {
      setError(res.error || 'Gagal membuat draft laporan')
      return
    }
    setReport(res.data)
    setLines(buildInitialLines(activeItems, res.data.id, []))
    setSuccessMsg('Draft laporan shift berhasil dibuat.')
  }

  const handleSaveDraft = async () => {
    if (!report) return
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)

    const val = validateShiftLines(lines)
    if (!val.isValid) {
      setErrorsByItem(val.errorsByItem)
      setError(val.generalError || 'Terdapat kesalahan pada input kuantitas')
      setIsSaving(false)
      return
    }

    const res = await saveShiftReportDraft({ reportId: report.id, notes, lines })
    setIsSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setErrorsByItem({})
    setSuccessMsg('Draft laporan berhasil disimpan.')
  }

  const handleSubmitReport = async () => {
    if (!report) return
    setIsSubmitting(true)
    setError(null)
    setSuccessMsg(null)

    const val = validateShiftLines(lines)
    if (!val.isValid) {
      setErrorsByItem(val.errorsByItem)
      setError(val.generalError || 'Validasi kuantitas gagal sebelum submit')
      setIsSubmitting(false)
      return
    }

    const saveRes = await saveShiftReportDraft({ reportId: report.id, notes, lines })
    if (saveRes.error) {
      setError(saveRes.error)
      setIsSubmitting(false)
      return
    }

    const submitRes = await submitShiftReport(report.id)
    setIsSubmitting(false)
    if (submitRes.error) {
      setError(submitRes.error)
      return
    }

    setSuccessMsg('Laporan shift berhasil disubmit!')
    setRefreshIndex((prev) => prev + 1)
  }

  return {
    selectedDate,
    setSelectedDate,
    selectedShiftId,
    setSelectedShiftId,
    shifts,
    report,
    lines,
    notes,
    setNotes,
    errorsByItem,
    error,
    successMsg,
    isLoading,
    isSaving,
    isSubmitting,
    handleLineChange,
    handleCreateDraft,
    handleSaveDraft,
    handleSubmitReport,
  }
}
