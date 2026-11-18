import { useRef, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { PinField } from '@/components/auth/PinField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { validateResetPin, type Account, type FieldErrors, type ResetPinForm } from '@/lib/auth/accounts'
import { accountErrorCode, useResetPinMutation } from '@/queries/accounts'
import { errorMessage } from '@/queries/unwrap'

interface ResetPinDialogProps {
  account: Account | null
  onClose: () => void
}

const EMPTY: ResetPinForm = { pin: '', confirmPin: '' }
const SESSION_NOTE = 'Sesi yang sedang aktif tetap berlaku sampai keluar.'

export function ResetPinDialog({ account, onClose }: ResetPinDialogProps) {
  const mutation = useResetPinMutation()
  const [values, setValues] = useState<ResetPinForm>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<ResetPinForm>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const submitting = useRef(false)
  const saving = mutation.isPending

  function close() {
    if (submitting.current) return
    setValues(EMPTY)
    setErrors({})
    setFormError(null)
    onClose()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!account || submitting.current) return
    setFormError(null)
    const validation = validateResetPin(values)
    setErrors(validation.success ? {} : validation.errors)
    if (!validation.success) return
    submitting.current = true
    try {
      const result = await mutation.mutateAsync({ userId: account.id, pin: validation.data })
      const note = result.sessionsRevoked === false ? ` ${SESSION_NOTE}` : ''
      toast.success(`PIN ${account.fullName} diganti.${note}`)
      submitting.current = false
      close()
    } catch (error) {
      if (accountErrorCode(error) === 'weak_pin') setErrors({ pin: errorMessage(error) })
      else setFormError(errorMessage(error))
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog open={account !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Reset PIN</DialogTitle>
            <DialogDescription>
              PIN baru untuk <strong className="text-foreground">{account?.fullName}</strong>
              {account && <> (@{account.username})</>}. Berikan PIN ini secara langsung.
            </DialogDescription>
          </DialogHeader>
          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <PinField id="reset-pin" label="PIN baru" autoComplete="new-password" autoFocus
            value={values.pin} error={errors.pin} disabled={saving}
            onChange={(pin) => setValues((current) => ({ ...current, pin }))} />
          <PinField id="reset-pin-confirm" label="Ulangi PIN baru" autoComplete="new-password"
            value={values.confirmPin} error={errors.confirmPin} disabled={saving}
            onChange={(confirmPin) => setValues((current) => ({ ...current, confirmPin }))} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {saving ? 'Menyimpan…' : 'Simpan PIN baru'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
