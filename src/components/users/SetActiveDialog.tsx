import { useRef, useState } from 'react'
import { Loader2, UserCheck, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import type { Account } from '@/lib/auth/accounts'
import { useSetAccountActiveMutation } from '@/queries/accounts'
import { errorMessage } from '@/queries/unwrap'

interface SetActiveDialogProps {
  account: Account | null
  onClose: () => void
}

function copyFor(account: Account) {
  if (account.isActive) {
    return {
      title: `Nonaktifkan ${account.fullName}?`,
      description: `${account.fullName} tidak bisa masuk lagi sampai diaktifkan kembali. Data dan riwayat yang sudah dicatat tetap tersimpan.`,
      confirm: 'Ya, nonaktifkan',
      done: `Akun ${account.fullName} dinonaktifkan.`,
    }
  }
  return {
    title: `Aktifkan ${account.fullName}?`,
    description: `${account.fullName} bisa masuk lagi memakai username @${account.username} dan PIN terakhirnya.`,
    confirm: 'Ya, aktifkan',
    done: `Akun ${account.fullName} diaktifkan.`,
  }
}

export function SetActiveDialog({ account, onClose }: SetActiveDialogProps) {
  const mutation = useSetAccountActiveMutation()
  const [formError, setFormError] = useState<string | null>(null)
  const submitting = useRef(false)
  const saving = mutation.isPending

  function close() {
    if (submitting.current) return
    setFormError(null)
    onClose()
  }

  async function confirm() {
    if (!account || submitting.current) return
    submitting.current = true
    setFormError(null)
    try {
      await mutation.mutateAsync({ userId: account.id, isActive: !account.isActive })
      toast.success(copyFor(account).done)
      submitting.current = false
      close()
    } catch (error) {
      // Covers self_action and last_admin: the contract message explains why.
      setFormError(errorMessage(error))
    } finally {
      submitting.current = false
    }
  }

  const copy = account ? copyFor(account) : null
  const deactivating = account?.isActive ?? false
  return (
    <AlertDialog open={account !== null} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia
            className={deactivating ? 'bg-danger-soft text-danger-foreground' : 'bg-success-soft text-success-foreground'}
          >
            {deactivating ? <UserX /> : <UserCheck />}
          </AlertDialogMedia>
          <AlertDialogTitle>{copy?.title}</AlertDialogTitle>
          <AlertDialogDescription>{copy?.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {formError && (
          <Alert variant="destructive">
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Batal</AlertDialogCancel>
          <Button variant={deactivating ? 'destructive' : 'default'} onClick={() => void confirm()} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {copy?.confirm}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
