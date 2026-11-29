import { useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { formatRupiah } from '@/lib/finance/money'
import {
  calculateBudget,
  calculateTotalPrice,
  createMonthlyPurchase,
  monthlyPurchaseInputSchema,
  parseNumericOrZeroInput,
  parseOptionalNumberInput,
  updateMonthlyPurchase,
  type MonthlyPurchaseItemOption,
  type MonthlyPurchaseRow,
} from '@/lib/finance/monthlyPurchase'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface MonthlyPurchaseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultPeriodMonth: string
  editing: MonthlyPurchaseRow | null
  items: MonthlyPurchaseItemOption[]
  onSaved: (savedPeriodMonth: string) => void
}

function initialNumber(value: number | undefined): string {
  return value === undefined ? '0' : String(value)
}

function initialOptionalNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

export function MonthlyPurchaseFormDialog({
  open,
  onOpenChange,
  defaultPeriodMonth,
  editing,
  items,
  onSaved,
}: MonthlyPurchaseFormDialogProps) {
  const [periodMonth, setPeriodMonth] = useState(() => editing?.periodMonth ?? defaultPeriodMonth)
  const [itemId, setItemId] = useState(() => editing?.itemId ?? '')
  const [qtyProduct, setQtyProduct] = useState(() => editing?.qtyProduct ?? '')
  const [plannedQty, setPlannedQty] = useState(() => initialNumber(editing?.plannedQty))
  const [unitPrice, setUnitPrice] = useState(() => initialOptionalNumber(editing?.unitPrice))
  const [cost, setCost] = useState(() => initialNumber(editing?.cost))
  const [costTouched, setCostTouched] = useState(() => Boolean(editing))
  const [actualQty, setActualQty] = useState(() => initialNumber(editing?.actualQty))
  const [transactionDate, setTransactionDate] = useState(() => editing?.transactionDate ?? '')
  const [vendor, setVendor] = useState(() => editing?.vendor ?? '')
  const [paidBy, setPaidBy] = useState(() => editing?.paidBy ?? '')
  const [notes, setNotes] = useState(() => editing?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const selectableItems = useMemo(
    () => items.filter((item) => item.isActive || item.id === editing?.itemId),
    [items, editing?.itemId],
  )

  const selectedItem = useMemo(
    () => selectableItems.find((item) => item.id === itemId) ?? null,
    [selectableItems, itemId],
  )

  const parsedPlannedQty = parseNumericOrZeroInput(plannedQty)
  const parsedUnitPrice = parseOptionalNumberInput(unitPrice)
  const parsedCost = parseNumericOrZeroInput(cost)
  const parsedActualQty = parseNumericOrZeroInput(actualQty)

  const priceInputsValid =
    Number.isFinite(parsedPlannedQty) &&
    parsedPlannedQty >= 0 &&
    (parsedUnitPrice === null || (Number.isFinite(parsedUnitPrice) && parsedUnitPrice >= 0))

  const computedTotalPrice = priceInputsValid
    ? calculateTotalPrice(parsedPlannedQty, parsedUnitPrice)
    : null
  const computedBudget = priceInputsValid
    ? calculateBudget(parsedPlannedQty, parsedUnitPrice)
    : null

  const estimatedBaseUnitCost =
    Number.isFinite(parsedCost) &&
    parsedCost > 0 &&
    Number.isFinite(parsedActualQty) &&
    parsedActualQty > 0
      ? Math.round((parsedCost / parsedActualQty) * 100) / 100
      : null

  const normalizedUnit = (selectedItem?.unitSymbol ?? '').trim().toLowerCase()
  const isSmallBaseUnit =
    normalizedUnit === 'ml' ||
    normalizedUnit === 'gr' ||
    normalizedUnit === 'g' ||
    normalizedUnit === 'gram'
  const suspiciousBaseUnitQty =
    isSmallBaseUnit &&
    estimatedBaseUnitCost !== null &&
    parsedActualQty > 0 &&
    parsedActualQty < 50 &&
    estimatedBaseUnitCost > 1000

  function syncDefaultCost(nextPlannedRaw: string, nextUnitPriceRaw: string) {
    if (costTouched) return
    const nextPlanned = parseNumericOrZeroInput(nextPlannedRaw)
    const nextUnitPrice = parseOptionalNumberInput(nextUnitPriceRaw)
    if (
      Number.isFinite(nextPlanned) &&
      nextPlanned >= 0 &&
      nextUnitPrice !== null &&
      Number.isFinite(nextUnitPrice) &&
      nextUnitPrice >= 0
    ) {
      const nextBudget = calculateBudget(nextPlanned, nextUnitPrice)
      if (nextBudget !== null) {
        setCost(String(nextBudget))
      }
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (isSaving) return
    onOpenChange(nextOpen)
  }

  async function savePurchase(keepOpen: boolean) {
    const parsed = monthlyPurchaseInputSchema.safeParse({
      periodMonth,
      itemId,
      qtyProduct,
      plannedQty: parsedPlannedQty,
      unitPrice: parsedUnitPrice,
      cost: parsedCost,
      actualQty: parsedActualQty,
      transactionDate,
      vendor,
      paidBy,
      notes,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Data belanja bulanan tidak valid.')
      return
    }

    setIsSaving(true)
    const result = editing
      ? await updateMonthlyPurchase(editing.id, parsed.data)
      : await createMonthlyPurchase(parsed.data)
    setIsSaving(false)

    if (!result.success) {
      setError(result.error)
      return
    }

    setError(null)
    const itemName = selectedItem?.name ?? 'Item'
    toast.success(
      editing
        ? `Belanja ${itemName} (${formatMonthIndonesian(parsed.data.periodMonth)}) diperbarui`
        : `Belanja ${itemName} (${formatMonthIndonesian(parsed.data.periodMonth)}) disimpan`,
    )
    onSaved(parsed.data.periodMonth)
    if (keepOpen && !editing) {
      setItemId('')
      setQtyProduct('')
      setPlannedQty('0')
      setUnitPrice('')
      setCost('0')
      setCostTouched(false)
      setActualQty('0')
      setNotes('')
    } else {
      onOpenChange(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    await savePurchase(false)
  }

  const unitHint = selectedItem
    ? `Satuan Master Data: ${selectedItem.unitName} (${selectedItem.unitSymbol}) · Kategori: ${selectedItem.categoryName}`
    : selectableItems.length === 0
      ? 'Belum ada item aktif di Master Data. Tambahkan item di menu Master Data terlebih dahulu.'
      : undefined

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Edit Belanja Bulanan' : 'Tambah Belanja Bulanan'}
          </DialogTitle>
          <DialogDescription>
            Harga Total dan Budget dihitung otomatis dari Harga Satuan × Rencana Pembelian. Kosongkan Harga Satuan untuk item seperti Buah dan isi Cost langsung.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="mp-period"
              label="Periode Bulan"
              required
              hint={periodMonth ? `Periode: ${formatMonthIndonesian(periodMonth)}` : undefined}
            >
              <Input
                id="mp-period"
                type="month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField id="mp-item" label="Item (Master Data)" required hint={unitHint}>
              <Select value={itemId} onValueChange={setItemId} disabled={isSaving || selectableItems.length === 0}>
                <SelectTrigger id="mp-item" className={`w-full ${fieldInputClass}`}>
                  <SelectValue placeholder="Pilih item dari Master Data" />
                </SelectTrigger>
                <SelectContent>
                  {selectableItems.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} ({item.unitSymbol})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              id="mp-qty-product"
              label="QTY Product (opsional)"
              hint="Contoh: 50 pcs, 1 karton"
            >
              <Input
                id="mp-qty-product"
                value={qtyProduct}
                onChange={(e) => setQtyProduct(e.target.value)}
                placeholder="50 pcs"
                maxLength={100}
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="mp-planned-qty"
              label={
                selectedItem
                  ? `Rencana Pembelian (${selectedItem.unitSymbol})`
                  : 'Rencana Pembelian'
              }
              required
              hint={
                selectedItem
                  ? `Wajib dalam satuan dasar: ${selectedItem.unitSymbol}`
                  : undefined
              }
            >
              <Input
                id="mp-planned-qty"
                inputMode="decimal"
                value={plannedQty}
                onChange={(e) => {
                  const next = e.target.value
                  setPlannedQty(next)
                  syncDefaultCost(next, unitPrice)
                }}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="mp-unit-price"
              label="Harga Satuan (Rp)"
              hint="Kosongkan untuk buah"
            >
              <CurrencyInput
                id="mp-unit-price"
                value={unitPrice}
                onValueChange={(next) => {
                  setUnitPrice(next)
                  syncDefaultCost(plannedQty, next)
                }}
                placeholder="Opsional"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>
          </div>

          <div className="grid gap-2 rounded-md border bg-muted/40 px-3 py-2.5 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
              <span className="text-xs font-medium text-muted-foreground">
                Harga Total (Otomatis)
              </span>
              <span className="text-base font-semibold num" data-testid="mp-computed-total-price">
                {computedTotalPrice === null ? '—' : formatRupiah(computedTotalPrice)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-start">
              <span className="text-xs font-medium text-muted-foreground">
                Budget (Otomatis)
              </span>
              <span className="text-base font-semibold num" data-testid="mp-computed-budget">
                {computedBudget === null ? '—' : formatRupiah(computedBudget)}
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              id="mp-cost"
              label="Cost Aktual (Rp)"
              required
              hint="Bisa menimpa Budget dengan angka aktual"
            >
              <CurrencyInput
                id="mp-cost"
                value={cost}
                onValueChange={(next) => {
                  setCost(next)
                  setCostTouched(true)
                }}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="mp-actual-qty"
              label={
                selectedItem
                  ? `Realisasi Pembelian (${selectedItem.unitSymbol})`
                  : 'Realisasi Pembelian'
              }
              required
              hint={
                selectedItem
                  ? `Wajib dalam satuan dasar: ${selectedItem.unitSymbol} (bukan dus/karton)`
                  : undefined
              }
            >
              <Input
                id="mp-actual-qty"
                inputMode="decimal"
                value={actualQty}
                onChange={(e) => setActualQty(e.target.value)}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="mp-transaction-date"
              label="Tanggal Transaksi"
              hint="Opsional, boleh di luar bulan periode"
            >
              <Input
                id="mp-transaction-date"
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>
          </div>

          {estimatedBaseUnitCost !== null && selectedItem && (
            <div
              className={
                suspiciousBaseUnitQty
                  ? 'flex items-start gap-2 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-xs text-warning-foreground'
                  : 'flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground'
              }
            >
              {suspiciousBaseUnitQty ? (
                <>
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>
                    Periksa satuan: estimasi HPP{' '}
                    <strong className="font-semibold">
                      {formatRupiah(estimatedBaseUnitCost)} / {selectedItem.unitSymbol}
                    </strong>{' '}
                    terlihat sangat tinggi. Pastikan Realisasi Pembelian diisi dalam satuan dasar (
                    <strong>{selectedItem.unitSymbol}</strong>), bukan jumlah dus/karton.
                  </span>
                </>
              ) : (
                <>
                  <span>Estimasi harga satuan dasar (masuk HPP)</span>
                  <span className="font-semibold text-foreground num">
                    {formatRupiah(estimatedBaseUnitCost)} / {selectedItem.unitSymbol}
                  </span>
                </>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="mp-vendor" label="Vendor (opsional)">
              <Input
                id="mp-vendor"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="Nama toko / supplier"
                maxLength={120}
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField id="mp-paid-by" label="Paid by (opsional)">
              <Input
                id="mp-paid-by"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                placeholder="Nama / rekening pembayar"
                maxLength={120}
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>
          </div>

          <FormField id="mp-notes" label="Notes (opsional)">
            <Textarea
              id="mp-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              disabled={isSaving}
              placeholder="Catatan tambahan pembelian…"
              className="text-base md:text-sm"
            />
          </FormField>

          <FormAlert message={error} />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => handleOpenChange(false)}
            >
              Batal
            </Button>
            {!editing && (
              <Button
                type="button"
                variant="secondary"
                disabled={isSaving || selectableItems.length === 0}
                onClick={() => void savePurchase(true)}
              >
                Simpan &amp; Tambah Lagi
              </Button>
            )}
            <Button type="submit" disabled={isSaving || selectableItems.length === 0}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan belanja'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
