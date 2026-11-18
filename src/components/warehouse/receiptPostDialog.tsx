import type { MouseEvent } from 'react'
import { Loader2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

interface PostConfirmDialogProps {
  open: boolean
  title: string
  description: string
  isPosting: boolean
  onCancel: () => void
  onConfirm: () => void
}

/** Irreversible "posting" confirmation shared by goods receipts and stocktakes. */
export function PostConfirmDialog({ open, title, description, isPosting, onCancel, onConfirm }: PostConfirmDialogProps) {
  function handleConfirm(event: MouseEvent<HTMLButtonElement>) {
    // Keep the dialog open until the request settles; the parent clears it afterwards.
    event.preventDefault()
    onConfirm()
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isPosting) onCancel()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPosting}>Batal</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm} disabled={isPosting}>
            {isPosting && <Loader2 className="animate-spin" />}
            {isPosting ? 'Memposting…' : 'Ya, posting'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
