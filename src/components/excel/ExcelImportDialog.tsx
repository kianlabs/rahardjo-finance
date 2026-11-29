import { useRef, useState, type ChangeEvent } from 'react'
import { AlertCircle, CheckCircle2, FileDown, FileUp, Loader2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ImportExecutionSummary } from '@/lib/excel/importers'
import {
  EXCEL_IMPORT_LIMITS,
  validateExcelFile,
  type ImportParseResult,
  type ImportPreviewRow,
} from '@/lib/excel/parseUtils'
import { ExcelReadError, readWorkbookFromFile, type ExcelWorkbook } from '@/lib/excel/workbook'

export interface ExcelImportDialogProps<T> {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  previewColumns: string[]
  parseWorkbook: (wb: ExcelWorkbook) => ImportParseResult<T>
  onCommit: (validRows: ImportPreviewRow<T>[]) => Promise<ImportExecutionSummary>
  onCompleted?: () => void
  onDownloadTemplate?: () => Promise<void> | void
}

type Step = 'select' | 'preview' | 'done'

const MAX_MB = EXCEL_IMPORT_LIMITS.maxFileBytes / (1024 * 1024)

export function ExcelImportDialog<T>({
  open,
  onOpenChange,
  title,
  description,
  previewColumns,
  parseWorkbook,
  onCommit,
  onCompleted,
  onDownloadTemplate,
}: ExcelImportDialogProps<T>) {
  const [step, setStep] = useState<Step>('select')
  const [fileName, setFileName] = useState<string>('')
  const [fileError, setFileError] = useState<string | null>(null)
  const [isReading, setIsReading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [parseResult, setParseResult] = useState<ImportParseResult<T> | null>(null)
  const [summary, setSummary] = useState<ImportExecutionSummary | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  function reset() {
    setStep('select')
    setFileName('')
    setFileError(null)
    setIsReading(false)
    setIsSaving(false)
    setParseResult(null)
    setSummary(null)
  }

  function handleOpenChange(next: boolean) {
    if (isSaving) return
    if (!next) reset()
    onOpenChange(next)
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setFileError(null)
    const validationErr = validateExcelFile(file)
    if (validationErr) {
      setFileError(validationErr)
      return
    }

    setIsReading(true)
    try {
      const wb = await readWorkbookFromFile(file)
      const parsed = parseWorkbook(wb)
      if (parsed.fileError) {
        setFileError(parsed.fileError)
        setParseResult(null)
        return
      }
      setFileName(file.name)
      setParseResult(parsed)
      setStep('preview')
    } catch (err) {
      setFileError(
        err instanceof ExcelReadError
          ? err.message
          : 'File Excel tidak bisa dibaca. Pastikan file .xlsx valid dan tidak terenkripsi.',
      )
    } finally {
      setIsReading(false)
    }
  }

  async function handleConfirm() {
    if (!parseResult || parseResult.validRows.length === 0 || isSaving) return
    setIsSaving(true)
    setFileError(null)
    try {
      const result = await onCommit(parseResult.validRows)
      setSummary(result)
      setStep('done')
      if (result.savedCount > 0) {
        onCompleted?.()
      }
    } catch {
      setFileError('Terjadi kesalahan saat menyimpan data impor. Coba lagi.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {fileError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertDescription>{fileError}</AlertDescription>
          </Alert>
        )}

        {step === 'select' && (
          <div className="grid gap-4">
            {onDownloadTemplate && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
                <div className="grid gap-0.5">
                  <span className="font-medium text-foreground">Belum punya format kolom yang sesuai?</span>
                  <span className="text-xs text-muted-foreground">
                    Unduh template siap isi (sudah dilengkapi sheet Petunjuk &amp; Referensi Master Data).
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void onDownloadTemplate()}
                  disabled={isReading}
                >
                  <FileDown />
                  Download Template
                </Button>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="excel-import-file">Pilih file Excel (.xlsx)</Label>
              <input
                id="excel-import-file"
                ref={inputRef}
                type="file"
                accept=".xlsx"
                onChange={(e) => void handleFileChange(e)}
                disabled={isReading}
                className="block w-full rounded-md border bg-card p-2 text-base file:mr-3 file:rounded file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm md:text-sm"
              />
            </div>

            <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
              <p className="mb-1.5 font-medium text-foreground">Panduan singkat pengisian banyak data:</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Isi mulai di bawah baris <code className="rounded bg-muted px-1">[CONTOH]</code> tanpa mengubah nama kolom header. Baris <code className="rounded bg-muted px-1">[CONTOH]</code> dilewati otomatis.
                </li>
                <li>
                  Format tanggal <code className="rounded bg-muted px-1">YYYY-MM-DD</code> (contoh: <code className="rounded bg-muted px-1">2026-11-15</code>) dan angka tanpa huruf (contoh: <code className="rounded bg-muted px-1">150000</code>).
                </li>
                <li>
                  Jika template menyertakan sheet <strong>Referensi Master Data</strong>, copy-paste Kode/Nama item dari sana agar tidak gagal cocok.
                </li>
                <li>
                  Maksimal {MAX_MB} MB dan {EXCEL_IMPORT_LIMITS.maxRows} baris per file. Anda akan melihat pratinjau validasi sebelum data disimpan.
                </li>
              </ul>
            </div>
          </div>
        )}

        {step === 'preview' && parseResult && (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{fileName}</span>
                <Badge variant="outline">Sheet: {parseResult.sheetName}</Badge>
                <Badge variant="good">{parseResult.validRows.length} baris valid</Badge>
                {parseResult.errorRows.length > 0 && (
                  <Badge variant="bad">{parseResult.errorRows.length} baris error</Badge>
                )}
                {parseResult.skippedExampleRows > 0 && (
                  <Badge variant="neutral">
                    {parseResult.skippedExampleRows} baris contoh dilewati
                  </Badge>
                )}
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={reset} disabled={isSaving}>
                Ganti file
              </Button>
            </div>

            {parseResult.allRows.length === 0 ? (
              <Alert>
                <AlertDescription>
                  Tidak ada baris data yang ditemukan di file ini (selain header atau baris contoh).
                </AlertDescription>
              </Alert>
            ) : (
              <>
                {parseResult.errors.length > 0 && (
                  <div
                    role="alert"
                    className="max-h-36 overflow-auto rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs"
                  >
                    <p className="mb-1.5 font-semibold text-destructive">
                      Daftar baris error (akan ditolak saat simpan):
                    </p>
                    <ul className="grid gap-1 text-destructive">
                      {parseResult.errors.map((err, i) => (
                        <li key={`${err.rowNumber}-${err.column}-${i}`}>
                          Baris {err.rowNumber} · Kolom <strong>{err.column}</strong>: {err.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="max-h-72 overflow-auto rounded-lg border">
                  <Table>
                    <TableHeader className="sticky top-0 bg-muted">
                      <TableRow>
                        <TableHead className="w-16">Baris</TableHead>
                        {previewColumns.map((col) => (
                          <TableHead key={col}>{col}</TableHead>
                        ))}
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parseResult.allRows.map((row) => (
                        <TableRow key={row.rowNumber}>
                          <TableCell className="num">{row.rowNumber}</TableCell>
                          {previewColumns.map((col) => (
                            <TableCell key={col} className="whitespace-nowrap">
                              {row.raw[col] || '—'}
                            </TableCell>
                          ))}
                          <TableCell className="whitespace-normal">
                            {row.status === 'valid' ? (
                              <Badge variant="good">Valid</Badge>
                            ) : (
                              <div className="grid gap-0.5">
                                <Badge variant="bad" className="w-fit">
                                  Error
                                </Badge>
                                {row.errors.map((e, i) => (
                                  <span
                                    key={`${e.column}-${i}`}
                                    className="text-xs text-destructive"
                                  >
                                    {e.column}: {e.reason}
                                  </span>
                                ))}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {parseResult.errorRows.length > 0 && parseResult.validRows.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Hanya {parseResult.validRows.length} baris valid yang akan disimpan.{' '}
                    {parseResult.errorRows.length} baris error akan dilewati.
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {step === 'done' && summary && (
          <div className="grid gap-3">
            <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <div className="grid gap-1 text-sm">
                <p className="font-medium">Impor selesai</p>
                <p className="text-muted-foreground">
                  {summary.savedCount} baris berhasil disimpan.
                  {parseResult && parseResult.errorRows.length > 0
                    ? ` ${parseResult.errorRows.length} baris ditolak saat validasi.`
                    : ''}
                  {summary.failedCount > 0 ? ` ${summary.failedCount} baris gagal disimpan.` : ''}
                </p>
              </div>
            </div>

            {summary.failures.length > 0 && (
              <div
                role="alert"
                className="max-h-40 overflow-auto rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
              >
                <p className="mb-1 font-semibold">Baris gagal disimpan:</p>
                <ul className="grid gap-1">
                  {summary.failures.map((f, idx) => (
                    <li key={`${f.rowNumber}-${idx}`}>
                      Baris {f.rowNumber}: {f.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === 'select' && (
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Batal
            </Button>
          )}

          {step === 'preview' && parseResult && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isSaving}
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={isSaving || parseResult.validRows.length === 0}
              >
                {isSaving ? <Loader2 className="animate-spin" /> : <FileUp />}
                {isSaving
                  ? 'Menyimpan…'
                  : `Simpan ${parseResult.validRows.length} baris valid`}
              </Button>
            </>
          )}

          {step === 'done' && (
            <Button type="button" onClick={() => handleOpenChange(false)}>
              Tutup
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
