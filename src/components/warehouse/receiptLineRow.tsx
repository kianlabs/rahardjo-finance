import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ReceiptFormOptions } from '@/lib/data/receipts'
import { formatRupiah } from '@/lib/finance/money'
import { lineSubtotal, unitsForItem, type ReceiptLineDraft } from './receiptFormat'

interface ReceiptLineRowProps {
  index: number
  line: ReceiptLineDraft
  options: ReceiptFormOptions
  disabled: boolean
  canRemove: boolean
  showCosts?: boolean
  priceError?: string
  onChange: (patch: Partial<ReceiptLineDraft>) => void
  onRemove: () => void
}

export function ReceiptLineRow({
  index,
  line,
  options,
  disabled,
  canRemove,
  showCosts = false,
  priceError,
  onChange,
  onRemove,
}: ReceiptLineRowProps) {
  const unitChoices = unitsForItem(options, line.itemId)
  const subtotal = lineSubtotal(line)

  function handleItemChange(itemId: string) {
    const item = options.items.find((candidate) => candidate.id === itemId)
    onChange({ itemId, unitId: item?.baseUnitId ?? '' })
  }

  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-12 sm:items-end sm:border-0 sm:p-0">
      <div className="grid gap-2 sm:col-span-6">
        <Label htmlFor={`receipt-item-${index}`}>
          Item <span className="text-danger-foreground">*</span>
        </Label>
        <Select value={line.itemId} onValueChange={handleItemChange} disabled={disabled}>
          <SelectTrigger id={`receipt-item-${index}`} className="w-full">
            <SelectValue placeholder="Pilih item" />
          </SelectTrigger>
          <SelectContent>
            {options.items.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                [{item.code}] {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2 sm:col-span-3">
        <Label htmlFor={`receipt-unit-${index}`}>
          Satuan <span className="text-danger-foreground">*</span>
        </Label>
        <Select value={line.unitId} onValueChange={(unitId) => onChange({ unitId })} disabled={disabled}>
          <SelectTrigger id={`receipt-unit-${index}`} className="w-full">
            <SelectValue placeholder="Pilih satuan" />
          </SelectTrigger>
          <SelectContent>
            {unitChoices.map((unit) => (
              <SelectItem key={unit.id} value={unit.id}>
                {unit.symbol} — {unit.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-end gap-2 sm:col-span-3">
        <div className="grid flex-1 gap-2">
          <Label htmlFor={`receipt-qty-${index}`}>
            Jumlah <span className="text-danger-foreground">*</span>
          </Label>
          <Input
            id={`receipt-qty-${index}`}
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            value={line.quantity}
            onChange={(event) => onChange({ quantity: event.target.value })}
            disabled={disabled}
            placeholder="0"
            className="num text-right text-base md:text-sm"
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          disabled={disabled || !canRemove}
          aria-label="Hapus baris"
          className="text-muted-foreground hover:text-danger-foreground"
        >
          <Trash2 />
        </Button>
      </div>
      {showCosts && (
        <div className="grid gap-2 sm:col-span-12 sm:grid-cols-12 sm:items-end">
          <div className="grid gap-2 sm:col-span-6">
            <Label htmlFor={`receipt-price-${index}`}>
              Harga satuan (Rp) <span className="text-danger-foreground">*</span>
            </Label>
            <Input
              id={`receipt-price-${index}`}
              type="text"
              inputMode="decimal"
              value={line.unitPrice}
              onChange={(event) => onChange({ unitPrice: event.target.value })}
              disabled={disabled}
              placeholder="0"
              aria-invalid={priceError ? true : undefined}
              aria-describedby={priceError ? `receipt-price-error-${index}` : undefined}
              className="num text-right text-base md:text-sm"
            />
            {priceError && (
              <p id={`receipt-price-error-${index}`} role="alert" className="text-xs text-danger-foreground">
                {priceError}
              </p>
            )}
          </div>
          <p className="num text-sm text-muted-foreground sm:col-span-6 sm:pb-2 sm:text-right">
            Subtotal {subtotal === null ? '—' : formatRupiah(subtotal)}
          </p>
        </div>
      )}
    </div>
  )
}
