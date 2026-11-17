import { useEffect, useState } from 'react'
import {
  createShiftReportDraft,
  fetchActiveItems,
  fetchShiftReport,
  fetchShiftReportLines,
  fetchShiftRevenueEntered,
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
  const [revenueEntered, setRevenueEntered] = useState<boolean>(false)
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
      if (shiftsRes.data?.length) {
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
        const [lRes, revRes] = await Promise.all([
          fetchShiftReportLines(repData.id),
          repData.incharge_id === userId ? fetchShiftRevenueEntered(repData.id) : Promise.resolve({ data: false, error: null }),
        ])
        if (active) {
          setLines(buildInitialLines(activeItems, repData.id, lRes.data || []))
          setRevenueEntered(Boolean(revRes.data))
        }
      } else {
        setLines([])
        setRevenueEntered(false)
      }
      setIsLoading(false)
    }
    void fetchReportData()
    return () => { active = false }
  }, [selectedDate, selectedShiftId, activeItems, refreshIndex, userId])

  const reloadRevenueStatus = async () => {
    if (!report || report.incharge_id !== userId) return
    const res = await fetchShiftRevenueEntered(report.id)
    if (res.data !== null) setRevenueEntered(res.data)
  }

  const handleLineChange = (itemId: string, field: keyof ShiftLineInput, value: number | string) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.item_id !== itemId) return l
        const updated = { ...l, [field]: value }
        if (field !== 'waste_reason') updated.closing_qty = calcClosing(updated)
        return updated
      })
    )
  }

  const handleCreateDraft = async () => {
    if (!userId) return setError('ID pengguna tidak valid. Silakan login kembali.')
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    const res = await createShiftReportDraft({ reportDate: selectedDate, shiftId: selectedShiftId, userId, activeItems, notes })
    setIsSaving(false)
    if (res.error || !res.data) return setError(res.error || 'Gagal membuat draft laporan')
    setReport(res.data)
    setLines(buildInitialLines(activeItems, res.data.id, []))
    setRevenueEntered(false)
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
    if (res.error) return setError(res.error)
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
    if (submitRes.error) return setError(submitRes.error)
    setSuccessMsg('Laporan shift berhasil disubmit!')
    setRefreshIndex((prev) => prev + 1)
  }

  const reload = () => setRefreshIndex((prev) => prev + 1)

  return {
    selectedDate, setSelectedDate, selectedShiftId, setSelectedShiftId,
    shifts, report, lines, notes, setNotes, revenueEntered,
    errorsByItem, error, successMsg, isLoading, isSaving, isSubmitting,
    handleLineChange, handleCreateDraft, handleSaveDraft, handleSubmitReport, reloadRevenueStatus, reload,
  }
}
