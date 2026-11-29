import { Pencil, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'

interface RowActionsProps {
  label: string
  busy: boolean
  onEdit?: () => void
  onDelete?: () => void
}

export function RowActions({ label, busy, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex justify-end gap-1">
      {onEdit && (
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onEdit} aria-label={`Ubah ${label}`}>
          <Pencil />
          Ubah
        </Button>
      )}
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="text-muted-foreground hover:text-destructive"
          disabled={busy}
          onClick={onDelete}
          aria-label={`Hapus ${label}`}
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  )
}

export function ActionHeader() {
  return <span className="sr-only">Aksi</span>
}
