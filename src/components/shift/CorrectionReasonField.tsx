import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface CorrectionReasonFieldProps {
  value: string
  onValueChange: (value: string) => void
}

export function CorrectionReasonField({ value, onValueChange }: CorrectionReasonFieldProps) {
  const length = value.trim().length
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="shift-correction-reason">Alasan koreksi (wajib)</Label>
        <span className={cn('num text-xs text-muted-foreground', length > 500 && 'font-medium text-danger-foreground')}>
          {length} / 500 karakter
        </span>
      </div>
      <Textarea
        id="shift-correction-reason"
        rows={3}
        required
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        aria-invalid={length > 500 || undefined}
        placeholder="Tuliskan kesalahan yang diperbaiki, misalnya salah hitung atau salah ketik catatan."
        className="min-h-24 text-base md:text-sm"
      />
      <p className="text-xs text-muted-foreground">Alasan ini disimpan di riwayat koreksi bersama nilai sebelumnya.</p>
    </div>
  )
}
