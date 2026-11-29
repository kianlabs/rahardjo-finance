import { useRef, useState, type ChangeEvent } from 'react'
import { CheckCircle2, FileDown, FileUp, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { buildMasterDataTemplateSheets } from '@/lib/excel/templates'
import { downloadWorkbook } from '@/lib/excel/workbook'
import type { MasterCatalog } from '@/lib/master/data'
import { DATASET_LABEL, IMPORT_DATASETS, IMPORT_LIMITS, type ImportDataset } from '@/lib/master/import'
import { ImportPreview } from './ImportPreview'
import { useImportFlow } from './useImportFlow'

interface ImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  catalog: MasterCatalog
  onImported: () => Promise<void> | void
}

const MAX_MB = IMPORT_LIMITS.maxFileBytes / (1024 * 1024)

export function ImportDialog({ open, onOpenChange, catalog, onImported }: ImportDialogProps) {
  const flow = useImportFlow(catalog, onImported)
  const [isDownloading, setIsDownloading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  function handleOpenChange(next: boolean) {
    if (flow.isSaving) return
    if (!next) flow.reset()
    onOpenChange(next)
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) void flow.chooseFile(file)
  }

  async function handleDownloadTemplate() {
    setIsDownloading(true)
    try {
      await downloadWorkbook(
        'template-master-data',
        buildMasterDataTemplateSheets({
          categories: catalog.categories,
          units: catalog.units,
        }),
      )
    } catch {
      toast.error('Gagal mengunduh template Master Data.')
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Impor master data</DialogTitle>
          <DialogDescription>
            Input banyak Kategori, Vendor, dan Item sekaligus lewat Excel (.xlsx) atau CSV. Hanya menambah data baru;
            data yang sudah ada tidak diubah.
          </DialogDescription>
        </DialogHeader>

        {flow.error && (
          <Alert variant="destructive">
            <AlertDescription>{flow.error}</AlertDescription>
          </Alert>
        )}

        {flow.step === 'pilih' && !flow.pendingCsv && (
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
              <div className="grid gap-0.5">
                <span className="font-medium text-foreground">Belum punya format Excel-nya?</span>
                <span className="text-xs text-muted-foreground">
                  Unduh template siap isi lengkap dengan sheet Kategori, Vendor, Item, Referensi Satuan, dan Petunjuk.
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleDownloadTemplate()}
                disabled={isDownloading || flow.isReading}
              >
                {isDownloading ? <Loader2 className="animate-spin" /> : <FileDown />}
                Download Template
              </Button>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="import-file">Pilih file Excel (.xlsx) atau CSV</Label>
              <input
                id="import-file"
                ref={inputRef}
                type="file"
                accept=".xlsx,.csv"
                onChange={handleFile}
                disabled={flow.isReading}
                className="block w-full rounded-md border bg-card p-2 text-base file:mr-3 file:rounded file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm md:text-sm"
              />
            </div>

            <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
              <p className="mb-1.5 font-medium text-foreground">Panduan singkat pengisian banyak data:</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Boleh isi satu sheet saja (misal <strong>Item</strong>) atau ketiganya sekaligus (<strong>Kategori → Vendor → Item</strong>).
                </li>
                <li>
                  Kolom wajib Item: <strong>Kode</strong>, <strong>Nama</strong>, <strong>Kategori</strong>, dan{' '}
                  <strong>Satuan Dasar</strong> (pakai simbol seperti <code className="rounded bg-muted px-1">gr</code>,{' '}
                  <code className="rounded bg-muted px-1">ml</code>, <code className="rounded bg-muted px-1">pcs</code>).
                </li>
                <li>
                  Isi angka biasa tanpa huruf (contoh: <code className="rounded bg-muted px-1">185000</code>). Format ribuan/desimal standar juga didukung.
                </li>
                <li>
                  Maksimal {MAX_MB} MB dan {IMPORT_LIMITS.maxRows} baris per sheet. Baris bertanda{' '}
                  <code className="rounded bg-muted px-1">[CONTOH]</code> dilewati otomatis.
                </li>
              </ul>
            </div>

            {flow.isReading && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Membaca file…
              </p>
            )}
          </div>
        )}

        {flow.step === 'pilih' && flow.pendingCsv && (
          <div className="grid gap-2">
            <Label htmlFor="import-dataset">File CSV ini berisi data apa?</Label>
            <Select onValueChange={(value) => flow.chooseCsvDataset(value as ImportDataset)}>
              <SelectTrigger id="import-dataset" className="w-full sm:w-64">
                <SelectValue placeholder="Pilih jenis data" />
              </SelectTrigger>
              <SelectContent>
                {IMPORT_DATASETS.map((dataset) => (
                  <SelectItem key={dataset} value={dataset}>
                    {DATASET_LABEL[dataset]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {flow.step === 'pratinjau' && flow.plan && (
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">
              File: <span className="font-medium text-foreground">{flow.fileName}</span>
            </p>
            <ImportPreview plan={flow.plan} />
          </div>
        )}

        {flow.step === 'selesai' && (
          <Alert>
            <CheckCircle2 />
            <AlertDescription>Impor selesai: {flow.summary}.</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          {flow.step === 'pratinjau' && (
            <>
              <Button type="button" variant="outline" onClick={flow.reset} disabled={flow.isSaving}>
                Pilih file lain
              </Button>
              <Button type="button" onClick={() => void flow.confirm()} disabled={flow.isSaving || flow.rowCount === 0}>
                {flow.isSaving ? <Loader2 className="animate-spin" /> : <FileUp />}
                {flow.isSaving ? 'Menyimpan…' : `Impor ${flow.rowCount} baris`}
              </Button>
            </>
          )}
          {flow.step === 'selesai' && (
            <Button type="button" onClick={() => handleOpenChange(false)}>
              Tutup
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
