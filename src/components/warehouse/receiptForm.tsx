import { useState, type FormEvent } from 'react'
import { AlertCircle, AlertTriangle, Loader2, Plus } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { createDraftReceipt } from '@/lib/data/receipts'
import type { ReceiptFormOptions } from '@/lib/data/receipts'
import { validateReceiptInput } from '@/lib/warehouse/receiptSchema'
import { blankLine, priceErrorsByLine, todayIsoDate, type ReceiptLineDraft } from './receiptFormat'
import { ReceiptHeaderFields, type ReceiptHeaderValues } from './receiptHeaderFields'
import { ReceiptLineRow } from './receiptLineRow'
import { ReceiptTotal } from './receiptTotal'

interface ReceiptFormProps {
  open: boolean
  options: ReceiptFormOptions
  showCosts?: boolean
  onClose: () => void
  onCreated: (message: string) => void
}

export function ReceiptForm({ open, options, showCosts, onClose, onCreated }: ReceiptFormProps) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-2xl">
        {/* Body mounts only while open, so every new receipt starts from a blank form. */}
        <ReceiptFormBody options={options} showCosts={showCosts} onClose={onClose} onCreated={onCreated} />
      </SheetContent>
    </Sheet>
  )
}

type ReceiptFormBodyProps = Omit<ReceiptFormProps, 'open'>

function ReceiptFormBody({ options, showCosts = false, onClose, onCreated }: ReceiptFormBodyProps) {
  const [header, setHeader] = useState<ReceiptHeaderValues>(() => ({
    vendorId: '',
    receivedDate: todayIsoDate(),
    invoiceNumber: '',
    notes: '',
  }))
  const [lines, setLines] = useState<ReceiptLineDraft[]>(() => [blankLine(options)])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [priceErrors, setPriceErrors] = useState<Record<number, string>>({})

  function updateLine(index: number, patch: Partial<ReceiptLineDraft>) {
    setLines((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setErrorMessage(null)
    setPriceErrors({})
    const payload = {
      ...header,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        unitId: line.unitId,
        quantity: Number(line.quantity),
        ...(showCosts ? { unitPrice: line.unitPrice } : {}),
      })),
    }
    const parsed = validateReceiptInput(payload, { requirePrice: showCosts })
    if (!parsed.success) {
      const byLine = priceErrorsByLine(parsed.error.issues)
      setPriceErrors(byLine)
      const other = parsed.error.issues.find((issue) => !(issue.path[0] === 'lines' && issue.path[2] === 'unitPrice'))
      setErrorMessage(other ? other.message : 'Periksa harga satuan yang ditandai.')
      return
    }
    setIsSubmitting(true)
    const result = await createDraftReceipt(payload, { requirePrice: showCosts })
    setIsSubmitting(false)
    if (!result.success) {
      setErrorMessage(result.error || 'Gagal menyimpan draf penerimaan.')
      return
    }
    const label = result.receiptNumber ? `Draf ${result.receiptNumber}` : 'Draf'
    onCreated(`${label} tersimpan. Posting untuk menambah stok gudang.`)
  }

  const missingMaster = options.vendors.length === 0 || options.items.length === 0

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b">
        <SheetTitle>Catat penerimaan barang</SheetTitle>
        <SheetDescription>Draf masuk ke Gudang Utama. Stok bertambah setelah posting.</SheetDescription>
      </SheetHeader>

      <div className="grid flex-1 content-start gap-4 overflow-y-auto p-4">
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        {missingMaster && (
          <Alert className="border-warning-border bg-warning-soft text-warning-foreground">
            <AlertTriangle />
            <AlertDescription className="text-warning-foreground">
              {options.vendors.length === 0 ? 'Belum ada vendor aktif.' : 'Belum ada item aktif.'}
            </AlertDescription>
          </Alert>
        )}

        <ReceiptHeaderFields
          values={header}
          vendors={options.vendors}
          disabled={isSubmitting}
          onChange={(patch) => setHeader((current) => ({ ...current, ...patch }))}
        />

        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">Rincian barang</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLines((current) => [...current, blankLine(options)])}
              disabled={isSubmitting || options.items.length === 0}
            >
              <Plus />
              Tambah baris
            </Button>
          </div>
          {lines.map((line, index) => (
            <ReceiptLineRow
              key={index}
              index={index}
              line={line}
              options={options}
              disabled={isSubmitting}
              canRemove={lines.length > 1}
              showCosts={showCosts}
              priceError={priceErrors[index]}
              onChange={(patch) => updateLine(index, patch)}
              onRemove={() => {
                setPriceErrors({})
                setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))
              }}
            />
          ))}
          <p className="text-xs text-muted-foreground">
            Maksimal 3 angka desimal. Satuan mengikuti master konversi item.
          </p>
        </div>
      </div>

      {showCosts && <ReceiptTotal lines={lines} />}
      <SheetFooter className="border-t sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting || missingMaster}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isSubmitting ? 'Menyimpan…' : 'Simpan draf'}
        </Button>
      </SheetFooter>
    </form>
  )
}
