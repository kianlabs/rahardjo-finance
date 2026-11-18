import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { StocktakeLocationOption } from '@/lib/data/stocktake'

export interface StocktakeHeaderValues {
  locationId: string
  countedOn: string
  reason: string
}

interface StocktakeHeaderFieldsProps {
  values: StocktakeHeaderValues
  locations: StocktakeLocationOption[]
  disabled: boolean
  onChange: (patch: Partial<StocktakeHeaderValues>) => void
}

function RequiredMark() {
  return <span className="text-danger-foreground">*</span>
}

export function StocktakeHeaderFields({ values, locations, disabled, onChange }: StocktakeHeaderFieldsProps) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="stocktake-location">
            Lokasi <RequiredMark />
          </Label>
          <Select value={values.locationId} onValueChange={(locationId) => onChange({ locationId })} disabled={disabled}>
            <SelectTrigger id="stocktake-location" className="w-full">
              <SelectValue placeholder="Pilih lokasi" />
            </SelectTrigger>
            <SelectContent>
              {locations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="stocktake-date">
            Tanggal hitung <RequiredMark />
          </Label>
          <Input
            id="stocktake-date"
            type="date"
            value={values.countedOn}
            onChange={(event) => onChange({ countedOn: event.target.value })}
            disabled={disabled}
            className="text-base md:text-sm"
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="stocktake-reason">
          Alasan <RequiredMark />
        </Label>
        <Textarea
          id="stocktake-reason"
          value={values.reason}
          onChange={(event) => onChange({ reason: event.target.value })}
          rows={2}
          maxLength={500}
          disabled={disabled}
          placeholder="Contoh: hitung fisik bersama gudang dan bar"
          className="text-base md:text-sm"
        />
        <p className="text-xs text-muted-foreground">Maksimal 500 karakter.</p>
      </div>
    </div>
  )
}
