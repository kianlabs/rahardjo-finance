import { Pencil, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function ActiveBadge({ isActive }: { isActive: boolean }) {
  return isActive ? <Badge variant="good">Aktif</Badge> : <Badge variant="neutral">Nonaktif</Badge>
}

interface RowActionsProps {
  label: string
  busy: boolean
  onEdit: () => void
  onDelete?: () => void
  isActive?: boolean
  onToggle?: () => void
}

export function RowActions({ label, busy, onEdit, onDelete, isActive, onToggle }: RowActionsProps) {
  return (
    <div className="flex justify-end gap-1">
      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onEdit} aria-label={`Ubah ${label}`}>
        <Pencil />
        Ubah
      </Button>
      {onToggle && (
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onToggle}>
          {isActive ? 'Nonaktifkan' : 'Aktifkan'}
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
