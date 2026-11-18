import { AlertCircle } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import type { GroupedStockItem } from '@/types/warehouse'

interface WarehouseTransferFieldsProps {
  items: GroupedStockItem[]
  selectedItemId: string
  onSelectItemId: (id: string) => void
  quantity: string
  onQuantityChange: (val: string) => void
  notes: string
  onNotesChange: (val: string) => void
  disabled: boolean
}

const qty = (value: number) => value.toLocaleString('id-ID')

function AfterTile({ label, value, tone }: { label: string; value: string; tone?: 'bad' | 'good' }) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={cn(
          'mt-0.5 font-semibold num',
          tone === 'bad' && 'text-danger-foreground',
          tone === 'good' && 'text-success-foreground',
        )}
      >
        {value}
      </div>
    </div>
  )
}

export function WarehouseTransferFields({
  items,
  selectedItemId,
  onSelectItemId,
  quantity,
  onQuantityChange,
  notes,
  onNotesChange,
  disabled,
}: WarehouseTransferFieldsProps) {
  const currentItem = items.find((i) => i.itemId === selectedItemId)
  const qtyNum = parseFloat(quantity) || 0
  const isOverStock = Boolean(currentItem && qtyNum > currentItem.warehouseStock)
  const afterWh = currentItem ? currentItem.warehouseStock - qtyNum : 0
  const afterBar = currentItem ? currentItem.barStock + qtyNum : 0

  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="transfer-item">Item</Label>
        <Select value={selectedItemId} onValueChange={onSelectItemId} disabled={disabled}>
          <SelectTrigger id="transfer-item" className="w-full">
            <SelectValue placeholder="Pilih item" />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.itemId} value={item.itemId}>
                [{item.itemCode}] {item.itemName} · gudang {qty(item.warehouseStock)} {item.baseUnit}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {currentItem && (
          <p className="text-xs text-muted-foreground">
            Tersedia di gudang{' '}
            <span className="font-medium text-foreground">
              {qty(currentItem.warehouseStock)} {currentItem.baseUnit}
            </span>{' '}
            · di bar {qty(currentItem.barStock)} {currentItem.baseUnit}
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="transfer-qty">Jumlah ({currentItem?.baseUnit || 'unit'})</Label>
        <Input
          id="transfer-qty"
          type="number"
          inputMode="decimal"
          step="any"
          value={quantity}
          onChange={(e) => onQuantityChange(e.target.value)}
          placeholder="Contoh: 500"
          disabled={disabled}
          aria-invalid={isOverStock}
          aria-describedby="transfer-qty-help"
          className="h-11 text-base num"
        />
        {isOverStock ? (
          <p id="transfer-qty-help" className="flex items-center gap-1 text-sm text-danger-foreground">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            Jumlah melebihi stok di gudang.
          </p>
        ) : (
          <p id="transfer-qty-help" className="text-xs text-muted-foreground">
            Maksimal 3 angka desimal.
          </p>
        )}
      </div>

      {currentItem && (
        <div className="grid grid-cols-2 gap-3">
          <AfterTile
            label="Gudang setelah"
            value={`${qty(afterWh)} ${currentItem.baseUnit}`}
            tone={afterWh < 0 ? 'bad' : undefined}
          />
          <AfterTile label="Bar setelah" value={`${qty(afterBar)} ${currentItem.baseUnit}`} tone="good" />
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor="transfer-notes">
          Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
        </Label>
        <Input
          id="transfer-notes"
          maxLength={200}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Alasan atau keterangan transfer"
          disabled={disabled}
          className="h-11 text-base md:h-9 md:text-sm"
        />
      </div>
    </div>
  )
}
