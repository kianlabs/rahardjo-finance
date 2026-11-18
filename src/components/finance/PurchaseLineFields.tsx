import { Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { NamedOption } from '@/lib/finance/api'
import { formatRupiah } from '@/lib/finance/money'
import { fieldInputClass, FormField } from './formParts'
import { linePreview, type LineDraft } from './purchaseDraft'

interface PurchaseLineFieldsProps {
  index: number
  line: LineDraft
  items: NamedOption[]
  canRemove: boolean
  onChange: (patch: Partial<LineDraft>) => void
  onRemove: () => void
}

export function PurchaseLineFields({ index, line, items, canRemove, onChange, onRemove }: PurchaseLineFieldsProps) {
  const preview = linePreview(line)
  const prefix = `purchase-line-${index}`
  return (
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <FormField id={`${prefix}-item`} label={`Item baris ${index + 1}`} required>
        <Select value={line.itemId} onValueChange={(itemId) => onChange({ itemId })}>
          <SelectTrigger id={`${prefix}-item`} className={`w-full ${fieldInputClass}`}>
            <SelectValue placeholder="Pilih item" />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormField>
      <FormField id={`${prefix}-qty`} label="Jumlah" required>
        <Input
          id={`${prefix}-qty`}
          inputMode="decimal"
          value={line.quantity}
          onChange={(e) => onChange({ quantity: e.target.value })}
          placeholder="0"
          className={fieldInputClass}
        />
      </FormField>
      <FormField id={`${prefix}-price`} label="Harga satuan (Rp)" required>
        <Input
          id={`${prefix}-price`}
          inputMode="decimal"
          value={line.unitPrice}
          onChange={(e) => onChange({ unitPrice: e.target.value })}
          placeholder="0"
          className={fieldInputClass}
        />
      </FormField>
      <div className="flex items-center justify-between gap-2 text-sm sm:col-span-3">
        <span className="text-muted-foreground">
          Subtotal{' '}
          <span className="font-medium text-foreground num">{preview === null ? '—' : formatRupiah(preview)}</span>
        </span>
        {canRemove && (
          <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
            <Trash2 />
            Hapus baris
          </Button>
        )}
      </div>
    </div>
  )
}
