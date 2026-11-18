import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OTHER_REASON, WASTE_REASONS } from './shiftLineFields'

interface WasteReasonFieldProps {
  idPrefix: string
  reason: string
  disabled: boolean
  missing: boolean
  onReasonChange: (reason: string) => void
}

export function WasteReasonField({ idPrefix, reason, disabled, missing, onReasonChange }: WasteReasonFieldProps) {
  const [isCustom, setIsCustom] = useState(false)
  const isPreset = WASTE_REASONS.includes(reason)
  const selectValue = isPreset ? reason : reason || isCustom ? OTHER_REASON : ''

  const handleSelect = (value: string) => {
    if (value === OTHER_REASON) {
      setIsCustom(true)
      if (isPreset) onReasonChange('')
      return
    }
    setIsCustom(false)
    onReasonChange(value)
  }

  return (
    <div className="grid gap-2">
      <Select value={selectValue} onValueChange={handleSelect} disabled={disabled}>
        <SelectTrigger
          id={`${idPrefix}-reason`}
          aria-label="Alasan rusak atau kedaluwarsa"
          aria-invalid={missing || undefined}
          className="w-full text-base data-[size=default]:h-11 md:text-sm"
        >
          <SelectValue placeholder="Pilih alasan" />
        </SelectTrigger>
        <SelectContent>
          {WASTE_REASONS.map((r) => (
            <SelectItem key={r} value={r}>
              {r}
            </SelectItem>
          ))}
          <SelectItem value={OTHER_REASON}>Lainnya (tulis sendiri)</SelectItem>
        </SelectContent>
      </Select>
      {selectValue === OTHER_REASON && (
        <Input
          id={`${idPrefix}-reason-text`}
          type="text"
          disabled={disabled}
          value={reason}
          maxLength={200}
          aria-label="Keterangan alasan rusak atau kedaluwarsa"
          aria-invalid={missing || undefined}
          placeholder="Tulis keterangan alasan"
          onChange={(e) => onReasonChange(e.target.value)}
          className="h-11 text-base md:text-sm"
        />
      )}
      {missing && <p className="text-sm text-danger-foreground">Alasan wajib diisi jika ada bahan rusak.</p>}
    </div>
  )
}
