import type { ChangeEvent } from 'react'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface ShiftNotesProps {
  notes: string
  onChangeNotes: (notes: string) => void
  isReadOnly: boolean
  error?: string
  inputId?: string
  label?: string
}

export function ShiftNotes({
  notes,
  onChangeNotes,
  isReadOnly,
  error,
  inputId = 'shift-notes',
  label = 'Catatan operasional shift',
}: ShiftNotesProps) {
  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => onChangeNotes(e.target.value)
  const isOver = notes.length > 500

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={inputId}>{label}</Label>
        <span className={cn('num text-xs text-muted-foreground', isOver && 'font-medium text-danger-foreground')}>
          {notes.length} / 500 karakter
        </span>
      </div>
      <Textarea
        id={inputId}
        rows={3}
        disabled={isReadOnly}
        value={notes}
        onChange={handleChange}
        aria-invalid={isOver || Boolean(error) || undefined}
        placeholder="Tuliskan kejadian khusus selama shift, misalnya mesin bermasalah atau stok datang terlambat."
        className="min-h-24 text-base md:text-sm"
      />
      {error && <p className="text-sm text-danger-foreground">{error}</p>}
    </div>
  )
}
