import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ReceiptVendorOption } from '@/lib/data/receipts'

export interface ReceiptHeaderValues {
  vendorId: string
  receivedDate: string
  invoiceNumber: string
  notes: string
}

interface ReceiptHeaderFieldsProps {
  values: ReceiptHeaderValues
  vendors: ReceiptVendorOption[]
  disabled: boolean
  onChange: (patch: Partial<ReceiptHeaderValues>) => void
}

const INPUT_CLASS = 'text-base md:text-sm'

export function ReceiptHeaderFields({ values, vendors, disabled, onChange }: ReceiptHeaderFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2">
        <Label htmlFor="receipt-vendor">
          Vendor <span className="text-danger-foreground">*</span>
        </Label>
        <Select value={values.vendorId} onValueChange={(vendorId) => onChange({ vendorId })} disabled={disabled}>
          <SelectTrigger id="receipt-vendor" className="w-full">
            <SelectValue placeholder="Pilih vendor" />
          </SelectTrigger>
          <SelectContent>
            {vendors.map((vendor) => (
              <SelectItem key={vendor.id} value={vendor.id}>
                {vendor.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="receipt-date">
          Tanggal terima <span className="text-danger-foreground">*</span>
        </Label>
        <Input
          id="receipt-date"
          type="date"
          value={values.receivedDate}
          onChange={(event) => onChange({ receivedDate: event.target.value })}
          disabled={disabled}
          className={INPUT_CLASS}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="receipt-invoice">Nomor faktur (opsional)</Label>
        <Input
          id="receipt-invoice"
          type="text"
          maxLength={100}
          value={values.invoiceNumber}
          onChange={(event) => onChange({ invoiceNumber: event.target.value })}
          disabled={disabled}
          className={INPUT_CLASS}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="receipt-notes">Catatan (opsional)</Label>
        <Input
          id="receipt-notes"
          type="text"
          maxLength={200}
          value={values.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          disabled={disabled}
          className={INPUT_CLASS}
        />
      </div>
    </div>
  )
}
