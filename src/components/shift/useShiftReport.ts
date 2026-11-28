import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { warehouseKeys } from '@/components/warehouse/useWarehouseStock'
import {
  createShiftReportDraft,
  deleteShiftReport,
  fetchShiftReport,
  fetchShiftReportLines,
  fetchShiftRevenueEntered,
  refreshShiftDraftOpenings,
  saveShiftReportDraft,
  submitShiftReport,
} from '@/lib/data/shiftReports'
import {
  buildInitialLines,
  calcClosing,
  getTodayLocalDateString,
  validateNotes,
  validateShiftLines,
  type ActiveItemWithUnit,
  type ShiftLineInput,
  type ShiftReportRow,
  type ShiftRow,
} from '@/lib/shift/calc'
import { canEditShiftOpening, getOpeningLockHint } from '@/lib/shift/openingRules'
import { dashboardKeys } from '@/queries/dashboard'
import { financeKeys } from '@/queries/finance'
import { useShiftMeta } from './useShiftMeta'

const AUTOSAVE_DEBOUNCE_MS = 3000

interface UseShiftReportOptions {
  includeRevenue?: boolean
}

export function useShiftReport(userId: string, options: UseShiftReportOptions = {}) {
  const queryClient = useQueryClient()
  const includeRevenue = options.includeRevenue ?? true
  const invalidateRelatedQueries = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.summary })
    void queryClient.invalidateQueries({ queryKey: financeKeys.all })
    void queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
  }, [queryClient])
  const [selectedDate, setSelectedDate] = useState<string>(getTodayLocalDateString())
  const [selectedShiftId, setSelectedShiftId] = useState<string>('')
  const [shifts, setShifts] = useState<ShiftRow[]>([])
  const [activeItems, setActiveItems] = useState<ActiveItemWithUnit[]>([])
  const [report, setReport] = useState<ShiftReportRow | null>(null)
  const [lines, setLines] = useState<ShiftLineInput[]>([])
  const [notes, setNotesState] = useState<string>('')
  const [revenueEntered, setRevenueEntered] = useState<boolean>(false)
  const [errorsByItem, setErrorsByItem] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isAutoSaving, setIsAutoSaving] = useState<boolean>(false)
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [autoSaveFailed, setAutoSaveFailed] = useState<boolean>(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [isDeleting, setIsDeleting] = useState<boolean>(false)
  const [refreshIndex, setRefreshIndex] = useState<number>(0)

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editVersionRef = useRef<number>(0)
  const activeReportIdRef = useRef<string | null>(null)
  const mountedRef = useRef<boolean>(true)

  const clearAutoSaveTimer = useCallback(() => {
    if (autoSaveTimerRef.current !== null) {
      clearTimeout(autoSaveTimerRef.current)
      autoSaveTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearAutoSaveTimer()
    }
  }, [clearAutoSaveTimer])

  const selectedShift = shifts.find((s) => s.id === selectedShiftId)
  const selectedShiftCode = selectedShift?.code ?? null
  const canEditOpening = canEditShiftOpening({ reportDate: selectedDate, shiftCode: selectedShiftCode })
  const openingHint = getOpeningLockHint({ reportDate: selectedDate, shiftCode: selectedShiftCode })
  const canEditDraft = Boolean(report && report.status === 'DRAFT' && report.incharge_id === userId)

  useShiftMeta(setShifts, setSelectedShiftId, setActiveItems)
  useEffect(() => {
    if (!selectedDate || !selectedShiftId) return
    let active = true
    clearAutoSaveTimer()
    async function fetchReportData() {
      setHasUnsavedChanges(false)
      setAutoSaveFailed(false)
      setIsAutoSaving(false)
      setLastSavedAt(null)
      setIsLoading(true)
      const { data: repData, error: repErr } = await fetchShiftReport(selectedDate, selectedShiftId)
      if (!active) return
      if (repErr) {
        setError(repErr)
        setIsLoading(false)
        return
      }
      activeReportIdRef.current = repData?.id ?? null
      setReport(repData)
      setNotesState(repData?.notes || '')
      if (repData) {
        if (repData.status === 'DRAFT' && repData.incharge_id === userId && !canEditOpening) {
          await refreshShiftDraftOpenings(repData.id)
        }
        const [lRes, revRes] = await Promise.all([
          fetchShiftReportLines(repData.id),
          includeRevenue && repData.incharge_id === userId
            ? fetchShiftRevenueEntered(repData.id)
            : Promise.resolve({ data: false, error: null }),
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
    return () => {
      active = false
      clearAutoSaveTimer()
    }
  }, [selectedDate, selectedShiftId, activeItems, refreshIndex, userId, includeRevenue, canEditOpening, clearAutoSaveTimer])

  useEffect(() => {
    if (
      !canEditDraft ||
      !report ||
      !hasUnsavedChanges ||
      autoSaveFailed ||
      isLoading ||
      isSaving ||
      isSubmitting ||
      isDeleting ||
      isAutoSaving
    ) {
      return
    }
    const reportId = report.id
    const versionAtSchedule = editVersionRef.current
    const snapshotLines = lines
    const snapshotNotes = notes

    clearAutoSaveTimer()
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null
      if (!validateShiftLines(snapshotLines).isValid || !validateNotes(snapshotNotes).isValid) {
        return
      }
      setIsAutoSaving(true)
      void saveShiftReportDraft({ reportId, notes: snapshotNotes, lines: snapshotLines })
        .then((res) => {
          if (!mountedRef.current || activeReportIdRef.current !== reportId) return
          setIsAutoSaving(false)
          if (res.error) {
            setAutoSaveFailed(true)
            return
          }
          setAutoSaveFailed(false)
          setLastSavedAt(new Date())
          if (editVersionRef.current === versionAtSchedule) {
            setHasUnsavedChanges(false)
          }
        })
        .catch(() => {
          if (!mountedRef.current || activeReportIdRef.current !== reportId) return
          setIsAutoSaving(false)
          setAutoSaveFailed(true)
        })
    }, AUTOSAVE_DEBOUNCE_MS)

    return () => {
      clearAutoSaveTimer()
    }
  }, [
    canEditDraft,
    report,
    hasUnsavedChanges,
    autoSaveFailed,
    lines,
    notes,
    isLoading,
    isSaving,
    isSubmitting,
    isDeleting,
    isAutoSaving,
    clearAutoSaveTimer,
  ])

  const setNotes = useCallback((value: string) => {
    editVersionRef.current += 1
    setNotesState(value)
    setHasUnsavedChanges(true)
    setAutoSaveFailed(false)
  }, [])

  const reloadRevenueStatus = async () => {
    if (!includeRevenue || !report || report.incharge_id !== userId) return
    const res = await fetchShiftRevenueEntered(report.id)
    if (res.data !== null) setRevenueEntered(res.data)
  }

  const reloadLines = async (reportId: string) => {
    const res = await fetchShiftReportLines(reportId)
    if (res.data) setLines(buildInitialLines(activeItems, reportId, res.data))
    return res.error
  }
  const handleLineChange = (itemId: string, field: keyof ShiftLineInput, value: number | string) => {
    editVersionRef.current += 1
    setHasUnsavedChanges(true)
    setAutoSaveFailed(false)
    setLines((prev) =>
      prev.map((l) => {
        if (l.item_id !== itemId) return l
        const updated =
          field === 'incoming_1_qty'
            ? { ...l, incoming_1_qty: Number(value) || 0, incoming_2_qty: 0 }
            : { ...l, [field]: value }
        if (field !== 'waste_reason') updated.closing_qty = calcClosing(updated)
        return updated
      })
    )
  }

  const handleCreateDraft = async () => {
    if (!userId) {
      const err = 'ID pengguna tidak valid. Silakan login kembali.'
      toast.error(err)
      return setError(err)
    }
    clearAutoSaveTimer()
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    const res = await createShiftReportDraft({ reportDate: selectedDate, shiftId: selectedShiftId, userId, activeItems, notes })
    setIsSaving(false)
    if (res.error || !res.data) {
      const err = res.error || 'Gagal membuat draft laporan'
      toast.error(err)
      return setError(err)
    }
    activeReportIdRef.current = res.data.id
    setReport(res.data)
    setHasUnsavedChanges(false)
    setAutoSaveFailed(false)
    setLastSavedAt(null)
    const loadErr = await reloadLines(res.data.id)
    if (loadErr) setError(loadErr)
    setRevenueEntered(false)
    const msg = 'Draf laporan shift berhasil dibuat.'
    setSuccessMsg(msg)
    toast.success(msg)
    invalidateRelatedQueries()
  }

  const handleSaveDraft = async () => {
    if (!report) return
    clearAutoSaveTimer()
    setIsSaving(true)
    setError(null)
    setSuccessMsg(null)
    const val = validateShiftLines(lines)
    if (!val.isValid) {
      setErrorsByItem(val.errorsByItem)
      const err = val.generalError || 'Terdapat kesalahan pada input kuantitas'
      setError(err)
      toast.error(err)
      setIsSaving(false)
      return
    }
    const res = await saveShiftReportDraft({ reportId: report.id, notes, lines })
    setIsSaving(false)
    if (res.error) {
      toast.error(res.error)
      return setError(res.error)
    }
    setErrorsByItem({})
    setHasUnsavedChanges(false)
    setAutoSaveFailed(false)
    setLastSavedAt(new Date())
    const loadErr = await reloadLines(report.id)
    if (loadErr) setError(loadErr)
    const msg = 'Draf laporan berhasil disimpan.'
    setSuccessMsg(msg)
    toast.success(msg)
    invalidateRelatedQueries()
  }

  const handleSubmitReport = async () => {
    if (!report) return
    clearAutoSaveTimer()
    setIsSubmitting(true)
    setError(null)
    setSuccessMsg(null)
    const val = validateShiftLines(lines)
    if (!val.isValid) {
      setErrorsByItem(val.errorsByItem)
      const err = val.generalError || 'Validasi kuantitas gagal sebelum submit'
      setError(err)
      toast.error(err)
      setIsSubmitting(false)
      return
    }
    const refreshRes = canEditOpening ? { error: null } : await refreshShiftDraftOpenings(report.id)
    const saveRes = refreshRes.error ? refreshRes : await saveShiftReportDraft({ reportId: report.id, notes, lines })
    if (saveRes.error) {
      setError(saveRes.error)
      toast.error(saveRes.error)
      setIsSubmitting(false)
      return
    }
    const submitRes = await submitShiftReport(report.id)
    setIsSubmitting(false)
    if (submitRes.error) {
      toast.error(submitRes.error)
      return setError(submitRes.error)
    }
    setHasUnsavedChanges(false)
    setAutoSaveFailed(false)
    const msg = 'Laporan shift berhasil disubmit!'
    setSuccessMsg(msg)
    toast.success(msg)
    invalidateRelatedQueries()
    setRefreshIndex((prev) => prev + 1)
  }

  const handleDeleteReport = async (reason?: string): Promise<boolean> => {
    if (!report) return false
    clearAutoSaveTimer()
    const wasSubmitted = report.status === 'SUBMITTED'
    setIsDeleting(true)
    setError(null)
    setSuccessMsg(null)
    const res = await deleteShiftReport(report.id, reason)
    setIsDeleting(false)
    if (res.error) {
      setError(res.error)
      toast.error(res.error)
      return false
    }
    activeReportIdRef.current = null
    setReport(null)
    setLines([])
    setNotesState('')
    setRevenueEntered(false)
    setErrorsByItem({})
    setHasUnsavedChanges(false)
    setAutoSaveFailed(false)
    setLastSavedAt(null)
    const msg = wasSubmitted
      ? 'Laporan shift terkirim berhasil dihapus. Stok telah dikembalikan dan Anda dapat membuat laporan baru.'
      : 'Draf laporan shift berhasil dihapus.'
    setSuccessMsg(msg)
    toast.success(msg)
    invalidateRelatedQueries()
    setRefreshIndex((prev) => prev + 1)
    return true
  }

  const reload = () => {
    clearAutoSaveTimer()
    invalidateRelatedQueries()
    setRefreshIndex((prev) => prev + 1)
  }

  return {
    selectedDate, setSelectedDate, selectedShiftId, setSelectedShiftId,
    selectedShiftCode, canEditOpening, openingHint,
    shifts, report, lines, notes, setNotes, revenueEntered,
    errorsByItem, error, successMsg, isLoading, isSaving, isAutoSaving, lastSavedAt, autoSaveFailed, isSubmitting, isDeleting,
    handleLineChange, handleCreateDraft, handleSaveDraft, handleSubmitReport, handleDeleteReport, reloadRevenueStatus, reload,
  }
}
