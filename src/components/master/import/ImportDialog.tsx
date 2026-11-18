import { useRef, type ChangeEvent } from 'react'
import { CheckCircle2, FileUp, Loader2 } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Impor master data</DialogTitle>
          <DialogDescription>
            Hanya menambah data baru (Kategori, Vendor, Item). Data yang sudah ada tidak diubah.
          </DialogDescription>
        </DialogHeader>

        {flow.error && (
          <Alert variant="destructive">
            <AlertDescription>{flow.error}</AlertDescription>
          </Alert>
        )}

        {flow.step === 'pilih' && !flow.pendingCsv && (
          <div className="grid gap-3">
            <Label htmlFor="import-file">File Excel (.xlsx) atau CSV</Label>
            <input
              id="import-file"
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={handleFile}
              disabled={flow.isReading}
              className="block w-full rounded-md border bg-card p-2 text-base file:mr-3 file:rounded file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm md:text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Maksimal {MAX_MB} MB dan {IMPORT_LIMITS.maxRows} baris per sheet. Urutan: Kategori, Vendor, lalu Item.
            </p>
            <p className="text-xs text-muted-foreground">
              Angka memakai format Indonesia: titik untuk ribuan, koma untuk desimal (1.500,5).
            </p>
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
