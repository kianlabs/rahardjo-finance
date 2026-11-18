import { useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, AlertTriangle, Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { createDraftStocktake } from '@/lib/data/stocktake'
import type { StocktakeFormOptions } from '@/lib/data/stocktake'
import { validateStocktakeInput } from '@/lib/warehouse/stocktakeSchema'
import { StocktakeCountTable } from './StocktakeCountTable'
import { StocktakeHeaderFields, type StocktakeHeaderValues } from './StocktakeHeaderFields'
import { todayIsoDate } from './stocktakeFormat'

interface StocktakeFormProps {
  open: boolean
  options: StocktakeFormOptions | null
  onClose: () => void
  onCreated: (message: string) => void
}

export function StocktakeForm({ open, options, onClose, onCreated }: StocktakeFormProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-2xl">
        <SheetHeader className="border-b">
          <SheetTitle>Catat stok opname</SheetTitle>
          <SheetDescription>
            Hasil hitung menjadi stok setelah posting. Selisih nol tidak membuat mutasi. Draf yang sudah disimpan
            tidak bisa dihapus dari halaman ini.
          </SheetDescription>
        </SheetHeader>
        {options ? (
          <StocktakeFormBody options={options} onClose={onClose} onCreated={onCreated} />
        ) : (
          <div className="grid gap-3 p-4" aria-busy="true">
            <Skeleton className="h-9" />
            <Skeleton className="h-20" />
            <Skeleton className="h-40" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

interface StocktakeFormBodyProps {
  options: StocktakeFormOptions
  onClose: () => void
  onCreated: (message: string) => void
}

function StocktakeFormBody({ options, onClose, onCreated }: StocktakeFormBodyProps) {
  const [header, setHeader] = useState<StocktakeHeaderValues>(() => ({
    locationId: '',
    countedOn: todayIsoDate(),
    reason: '',
  }))
  const [counted, setCounted] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const { locationId } = header

  const lines = useMemo(
    () => options.balances.filter((balance) => balance.locationId === locationId),
    [options, locationId]
  )
  const negativeNames = useMemo(
    () => options.negativeStocks.filter((row) => row.locationId === locationId).map((row) => row.itemName),
    [options, locationId]
  )

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setErrorMessage(null)
    if (lines.length === 0) {
      setErrorMessage('Tidak ada item yang bisa dihitung di lokasi ini.')
      return
    }
    const missing = lines.find((line) => counted[line.itemId] === undefined || counted[line.itemId].trim() === '')
    if (missing) {
      setErrorMessage(`Isi hasil hitung untuk ${missing.itemName}.`)
      return
    }
    const payload = {
      ...header,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        systemQty: line.systemQty,
        countedQty: Number(counted[line.itemId]),
      })),
    }
    const parsed = validateStocktakeInput(payload)
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || 'Data stok opname tidak valid.')
      return
    }
    setIsSubmitting(true)
    const result = await createDraftStocktake(payload)
    setIsSubmitting(false)
    if (!result.success) {
      setErrorMessage(result.error || 'Gagal menyimpan draf stok opname.')
      return
    }
    onCreated('Draf stok opname tersimpan. Posting untuk mencatat selisih sebagai mutasi.')
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex min-h-0 flex-1 flex-col">
      <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        <StocktakeHeaderFields
          values={header}
          locations={options.locations}
          disabled={isSubmitting}
          onChange={(patch) => setHeader((current) => ({ ...current, ...patch }))}
        />
        {locationId && negativeNames.length > 0 && (
          <Alert className="border-warning-border bg-warning-soft text-warning-foreground">
            <AlertTriangle />
            <AlertDescription className="text-warning-foreground">
              Stok sistem sudah negatif untuk {negativeNames.join(', ')}. Kebijakan stok negatif belum ditetapkan,
              item itu tidak masuk hitungan.
            </AlertDescription>
          </Alert>
        )}
        {locationId && lines.length === 0 && (
          <p className="text-sm text-muted-foreground">Tidak ada item yang bisa dihitung di lokasi ini.</p>
        )}
        {lines.length > 0 && (
          <StocktakeCountTable
            lines={lines}
            counted={counted}
            disabled={isSubmitting}
            onCountChange={(itemId, value) => setCounted((current) => ({ ...current, [itemId]: value }))}
          />
        )}
      </div>
      <SheetFooter className="border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting || !locationId}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isSubmitting ? 'Menyimpan…' : 'Simpan draf'}
        </Button>
      </SheetFooter>
    </form>
  )
}
