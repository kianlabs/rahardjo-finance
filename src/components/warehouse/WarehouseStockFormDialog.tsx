import { useMemo, useState, type FormEvent } from 'react'
import { Loader2, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { fieldInputClass, FormAlert, FormField } from '@/components/finance/formParts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { formatQuantity, formatRupiah } from '@/lib/finance/money'
import {
  parseNumericOrZeroInput,
  parseOptionalNumberInput,
  type MonthlyPurchaseItemOption,
} from '@/lib/finance/monthlyPurchase'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import {
  calculateEndingStock,
  calculateWarehouseStockValue,
  createWarehouseStock,
  deriveWarehouseStockStatus,
  isDirectToBarItem,
  updateWarehouseStock,
  warehouseStockInputSchema,
  type WarehouseStockRow,
} from '@/lib/warehouse/warehouseStock'
import { WAREHOUSE_STATUS_BADGE } from './warehouseStockColumns'

interface WarehouseStockFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultPeriodMonth: string
  editing: WarehouseStockRow | null
  preselectedItemId?: string
  items: MonthlyPurchaseItemOption[]
  incomingByItem: Record<string, number>
  onSaved: (savedPeriodMonth: string) => void
}

function initialNumber(value: number | undefined): string {
  return value === undefined ? '0' : String(value)
}

function initialOptionalNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

export function WarehouseStockFormDialog({
  open,
  onOpenChange,
  defaultPeriodMonth,
  editing,
  preselectedItemId,
  items,
  incomingByItem,
  onSaved,
}: WarehouseStockFormDialogProps) {
  const [periodMonth, setPeriodMonth] = useState(() => editing?.periodMonth ?? defaultPeriodMonth)
  const [itemId, setItemId] = useState(() => editing?.itemId ?? preselectedItemId ?? '')
  const [openingStock, setOpeningStock] = useState(() => initialNumber(editing?.openingStock))
  const [stockOut, setStockOut] = useState(() => initialNumber(editing?.stockOut))
  const [unitPrice, setUnitPrice] = useState(() => initialOptionalNumber(editing?.unitPrice))
  const [expiryDate, setExpiryDate] = useState(() => editing?.expiryDate ?? '')
  const [supplierName, setSupplierName] = useState(() => editing?.supplierName ?? '')
  const [notes, setNotes] = useState(() => editing?.notes ?? '')
  const [confirmNegative, setConfirmNegative] = useState(
    () => Boolean(editing && editing.endingStock < 0),
  )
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

  const selectedIsDirectToBar = selectedItem
    ? isDirectToBarItem({ name: selectedItem.name, categoryName: selectedItem.categoryName })
    : false

  const stockIn = useMemo(() => {
    if (!itemId || selectedIsDirectToBar) return 0
    if (periodMonth === defaultPeriodMonth) {
      return incomingByItem[itemId] ?? 0
    }
    if (editing && editing.itemId === itemId && editing.periodMonth === periodMonth) {
      return editing.stockIn
    }
    return 0
  }, [itemId, selectedIsDirectToBar, periodMonth, defaultPeriodMonth, incomingByItem, editing])

  const parsedOpening = parseNumericOrZeroInput(openingStock)
  const parsedOut = parseNumericOrZeroInput(stockOut)
  const parsedUnitPrice = parseOptionalNumberInput(unitPrice)

  const qtyValid =
    Number.isFinite(parsedOpening) && Number.isFinite(parsedOut) && parsedOut >= 0
  const priceValid =
    parsedUnitPrice === null || (Number.isFinite(parsedUnitPrice) && parsedUnitPrice >= 0)

  const computedEndingStock = qtyValid
    ? calculateEndingStock(parsedOpening, stockIn, parsedOut)
    : 0
  const computedStatus = deriveWarehouseStockStatus(computedEndingStock)
  const computedTotalValue =
    qtyValid && priceValid
      ? calculateWarehouseStockValue(computedEndingStock, parsedUnitPrice)
      : null
  const isNegativeEnding = qtyValid && computedEndingStock < 0
  const statusMeta = WAREHOUSE_STATUS_BADGE[computedStatus]

  function handleOpenChange(nextOpen: boolean) {
    if (isSaving) return
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    if (selectedIsDirectToBar) {
      setError('Item Buah dan Es Batu langsung ke Bar dan tidak masuk Gudang.')
      return
    }

    const parsed = warehouseStockInputSchema.safeParse({
      periodMonth,
      itemId,
      openingStock: parsedOpening,
      stockOut: parsedOut,
      unitPrice: parsedUnitPrice,
      expiryDate,
      supplierName,
      notes,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Data stok gudang tidak valid.')
      return
    }

    if (isNegativeEnding && !confirmNegative) {
      setError(
        'Barang Keluar membuat Stok Akhir menjadi negatif. Centang konfirmasi di bawah jika memang sesuai kondisi fisik.',
      )
      return
    }

    setIsSaving(true)
    const result = editing
      ? await updateWarehouseStock(editing.id, parsed.data)
      : await createWarehouseStock(parsed.data)
    setIsSaving(false)

    if (!result.success) {
      setError(result.error)
      return
    }

    setError(null)
    const itemName = selectedItem?.name ?? 'Item'
    toast.success(
      editing
        ? `Stok gudang ${itemName} (${formatMonthIndonesian(parsed.data.periodMonth)}) diperbarui`
        : `Stok gudang ${itemName} (${formatMonthIndonesian(parsed.data.periodMonth)}) disimpan`,
    )
    onOpenChange(false)
    onSaved(parsed.data.periodMonth)
  }

  const unitLabel = selectedItem?.unitSymbol ?? 'unit'
  const itemHint = selectedItem
    ? `Kode: ${selectedItem.code} · Satuan Master Data: ${selectedItem.unitName} (${selectedItem.unitSymbol}) · Kategori: ${selectedItem.categoryName}`
    : selectableItems.length === 0
      ? 'Belum ada item aktif di Master Data. Tambahkan item di menu Master Data terlebih dahulu.'
      : 'Item Buah dan Es Batu langsung ke Bar sehingga tidak masuk Gudang.'

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Edit Stok Gudang' : 'Tambah Stok Gudang'}
          </DialogTitle>
          <DialogDescription>
            Barang Masuk terisi otomatis dari Realisasi Belanja Bulanan (kecuali Buah &amp; Es Batu yang langsung ke Bar). Stok Akhir, Status, dan Total Nilai Stok dihitung otomatis.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <FormField
              id="ws-period"
              label="Periode Bulan"
              required
              hint={periodMonth ? `Periode: ${formatMonthIndonesian(periodMonth)}` : undefined}
            >
              <Input
                id="ws-period"
                type="month"
                value={periodMonth}
                onChange={(e) => setPeriodMonth(e.target.value)}
                required
                className={fieldInputClass}
              />
            </FormField>

            <FormField id="ws-item" label="Item Master Data" required hint={itemHint}>
              <Select
                value={itemId}
                onValueChange={(value) => {
                  setItemId(value)
                  setError(null)
                }}
              >
                <SelectTrigger id="ws-item" className="h-11 w-full md:h-9">
                  <SelectValue placeholder="Pilih item gudang…" />
                </SelectTrigger>
                <SelectContent>
                  {selectableItems.map((item) => {
                    const directToBar = isDirectToBarItem({
                      name: item.name,
                      categoryName: item.categoryName,
                    })
                    return (
                      <SelectItem
                        key={item.id}
                        value={item.id}
                        disabled={directToBar && item.id !== editing?.itemId}
                      >
                        [{item.code}] {item.name} ({item.unitSymbol})
                        {directToBar ? ' — Langsung ke Bar' : ''}
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <div className="grid items-start gap-4 sm:grid-cols-3">
            <FormField
              id="ws-opening"
              label={`Stok Awal (${unitLabel})`}
              required
              hint="Sisa stok awal bulan di gudang"
            >
              <Input
                id="ws-opening"
                type="text"
                inputMode="decimal"
                value={openingStock}
                onChange={(e) => {
                  setOpeningStock(e.target.value)
                  setConfirmNegative(false)
                }}
                placeholder="0"
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="ws-in"
              label={`Barang Masuk (${unitLabel})`}
              hint="Otomatis dari Realisasi Belanja Bulanan"
            >
              <Input
                id="ws-in"
                type="text"
                value={formatQuantity(stockIn)}
                readOnly
                disabled
                className={`${fieldInputClass} bg-muted/50`}
              />
            </FormField>

            <FormField
              id="ws-out"
              label={`Barang Keluar (${unitLabel})`}
              required
              hint="Input manual (siap otomatis dari Daily Sold di Fase 4)"
            >
              <Input
                id="ws-out"
                type="text"
                inputMode="decimal"
                value={stockOut}
                onChange={(e) => {
                  setStockOut(e.target.value)
                  setConfirmNegative(false)
                }}
                placeholder="0"
                className={fieldInputClass}
              />
            </FormField>
          </div>

          <div className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-3">
            <div className="grid gap-0.5">
              <span className="text-xs text-muted-foreground">Stok Akhir (otomatis)</span>
              <span
                className={`text-base font-semibold num ${isNegativeEnding ? 'text-destructive' : ''}`}
              >
                {qtyValid ? `${formatQuantity(computedEndingStock)} ${unitLabel}` : '—'}
              </span>
              <span className="text-xs text-muted-foreground">Stok Awal + Masuk − Keluar</span>
            </div>
            <div className="grid gap-1">
              <span className="text-xs text-muted-foreground">Status Stok (otomatis)</span>
              <div>
                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">Perlu Restock jika ≤ 2</span>
            </div>
            <div className="grid gap-0.5">
              <span className="text-xs text-muted-foreground">Total Nilai Stok (otomatis)</span>
              <span
                className={`text-base font-semibold num ${
                  computedTotalValue !== null && computedTotalValue < 0 ? 'text-destructive' : ''
                }`}
              >
                {computedTotalValue === null ? '—' : formatRupiah(computedTotalValue)}
              </span>
              <span className="text-xs text-muted-foreground">Stok Akhir × Harga per Unit</span>
            </div>
          </div>

          {isNegativeEnding && (
            <div
              role="alert"
              className="grid gap-2.5 rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm text-warning-foreground"
            >
              <div className="flex items-start gap-2">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <p>
                  Peringatan: Barang Keluar ({formatQuantity(parsedOut)} {unitLabel}) melebihi stok tersedia ({formatQuantity(parsedOpening + stockIn)} {unitLabel}), sehingga Stok Akhir menjadi{' '}
                  <strong className="num">
                    {formatQuantity(computedEndingStock)} {unitLabel}
                  </strong>
                  .
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                <Checkbox
                  id="ws-confirm-negative"
                  checked={confirmNegative}
                  onCheckedChange={(checked) => {
                    setConfirmNegative(checked === true)
                    if (checked === true) setError(null)
                  }}
                />
                <span>Tetap simpan dengan Stok Akhir negatif</span>
              </label>
            </div>
          )}

          <div className="grid items-start gap-4 sm:grid-cols-3">
            <FormField
              id="ws-unit-price"
              label="Harga per Unit (Rp)"
              hint="Boleh kosong"
            >
              <CurrencyInput
                id="ws-unit-price"
                value={unitPrice}
                onValueChange={setUnitPrice}
                placeholder="Kosongkan jika belum ada"
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="ws-expiry"
              label="Tanggal Kadaluarsa"
              hint="Boleh kosong"
            >
              <Input
                id="ws-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className={fieldInputClass}
              />
            </FormField>

            <FormField
              id="ws-supplier"
              label="Nama Pemasok"
              hint="Boleh kosong"
            >
              <Input
                id="ws-supplier"
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="Mis. CV Kopi Nusantara"
                maxLength={120}
                className={fieldInputClass}
              />
            </FormField>
          </div>

          <FormField id="ws-notes" label="Catatan" hint="Opsional">
            <Textarea
              id="ws-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan tambahan stok gudang…"
              maxLength={500}
              rows={2}
            />
          </FormField>

          {error && <FormAlert message={error} />}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => handleOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSaving || selectableItems.length === 0}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
