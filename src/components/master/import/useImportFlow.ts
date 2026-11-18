import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'

import type { MasterCatalog } from '@/lib/master/data'
import { buildImportPlan, type ImportDataset, type ImportPlan, type ImportWorkbook, type RawTable } from '@/lib/master/import'
import { saveImportPlan, importableRowCount } from '@/lib/master/importData'
import { nextStateAfterSave } from '@/lib/master/importOutcome'
import { ImportFileError, readImportFile } from '@/lib/master/importFile'

export type ImportStep = 'pilih' | 'pratinjau' | 'selesai'

interface PendingCsv {
  table: RawTable
}

function toCatalog(catalog: MasterCatalog) {
  return {
    categories: catalog.categories.map(({ id, name }) => ({ id, name })),
    units: catalog.units,
    vendors: catalog.vendors.map(({ name }) => ({ name })),
    items: catalog.items.map(({ code }) => ({ code })),
  }
}

async function reloadSafely(onImported: () => Promise<void> | void): Promise<void> {
  try {
    await onImported()
  } catch {
    toast.error('Data tersimpan, tetapi daftar gagal dimuat ulang. Muat ulang halaman.')
  }
}

/** State machine for the import dialog: pick a file, review the plan, save. */
export function useImportFlow(catalog: MasterCatalog, onImported: () => Promise<void> | void) {
  const [step, setStep] = useState<ImportStep>('pilih')
  const [fileName, setFileName] = useState<string | null>(null)
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [pendingCsv, setPendingCsv] = useState<PendingCsv | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isReading, setIsReading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [summary, setSummary] = useState<string | null>(null)
  const savingLock = useRef(false)

  const reset = useCallback(() => {
    setStep('pilih')
    setFileName(null)
    setPlan(null)
    setPendingCsv(null)
    setError(null)
    setSummary(null)
  }, [])

  const planFrom = useCallback(
    (workbook: ImportWorkbook) => {
      setPlan(buildImportPlan(workbook, toCatalog(catalog)))
      setStep('pratinjau')
    },
    [catalog],
  )

  const chooseFile = useCallback(
    async (file: File) => {
      setError(null)
      setIsReading(true)
      try {
        const parsed = await readImportFile(file)
        setFileName(file.name)
        if (parsed.kind === 'csv') setPendingCsv({ table: parsed.table })
        else planFrom(parsed.workbook)
      } catch (cause) {
        setError(cause instanceof ImportFileError ? cause.message : 'File tidak bisa dibaca. Pastikan formatnya .xlsx atau .csv yang valid.')
      } finally {
        setIsReading(false)
      }
    },
    [planFrom],
  )

  const chooseCsvDataset = useCallback(
    (dataset: ImportDataset) => {
      if (!pendingCsv) return
      planFrom({ [dataset]: pendingCsv.table })
      setPendingCsv(null)
    },
    [pendingCsv, planFrom],
  )

  const confirm = useCallback(async () => {
    if (!plan || savingLock.current) return
    savingLock.current = true
    setIsSaving(true)
    setError(null)
    try {
      const outcome = await saveImportPlan(plan)
      if (outcome.saved.length > 0) await reloadSafely(onImported)
      const next = nextStateAfterSave(outcome)
      if (next.step === 'selesai') {
        setSummary(next.summary)
        setStep('selesai')
        toast.success(`Impor selesai: ${next.summary}.`)
        return
      }
      if (next.step === 'pilih') reset()
      setError(next.error)
    } finally {
      savingLock.current = false
      setIsSaving(false)
    }
  }, [plan, onImported, reset])

  const rowCount = plan ? importableRowCount(plan) : 0
  return { step, fileName, plan, pendingCsv, error, isReading, isSaving, summary, rowCount, chooseFile, chooseCsvDataset, confirm, reset }
}
