import { useRef, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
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
import { changeOwnPin, changePinSchema } from '@/lib/auth/pin'
import { PinField } from './PinField'

interface ChangePinDialogProps {
  isOpen: boolean
  onClose: () => void
}

type PinValues = { currentPin: string; newPin: string; confirmPin: string }
type PinErrors = Partial<Record<keyof PinValues, string>>

const EMPTY_VALUES: PinValues = { currentPin: '', newPin: '', confirmPin: '' }

function collectErrors(values: PinValues): PinErrors | null {
  const parsed = changePinSchema.safeParse(values)
  if (parsed.success) return null
  const errors: PinErrors = {}
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof PinValues
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}

export function ChangePinDialog({ isOpen, onClose }: ChangePinDialogProps) {
  const [values, setValues] = useState<PinValues>(EMPTY_VALUES)
  const [errors, setErrors] = useState<PinErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)

  function reset() {
    setValues(EMPTY_VALUES)
    setErrors({})
    setFormError(null)
  }

  function close() {
    if (submitting.current) return
    reset()
    onClose()
  }

  function setField(key: keyof PinValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting.current) return
    setFormError(null)
    const found = collectErrors(values)
    setErrors(found ?? {})
    if (found) return
    submitting.current = true
    setSaving(true)
    const result = await changeOwnPin({ currentPin: values.currentPin, newPin: values.newPin })
    submitting.current = false
    setSaving(false)
    if (!result.success) {
      setFormError(result.error || 'Gagal mengganti PIN. Coba lagi.')
      return
    }
    toast.success('PIN berhasil diganti.')
    if (result.warning) toast.warning(result.warning)
    reset()
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Ganti PIN</DialogTitle>
            <DialogDescription>
              PIN terdiri dari 6 digit angka. Perangkat lain akan diminta masuk ulang.
            </DialogDescription>
          </DialogHeader>
          {formError && (
            <Alert variant="destructive">
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}
          <PinField id="pin-current" label="PIN saat ini" autoComplete="current-password" autoFocus
            value={values.currentPin} error={errors.currentPin} disabled={saving}
            onChange={(value) => setField('currentPin', value)} />
          <PinField id="pin-new" label="PIN baru" autoComplete="new-password"
            value={values.newPin} error={errors.newPin} disabled={saving}
            onChange={(value) => setField('newPin', value)} />
          <PinField id="pin-confirm" label="Ulangi PIN baru" autoComplete="new-password"
            value={values.confirmPin} error={errors.confirmPin} disabled={saving}
            onChange={(value) => setField('confirmPin', value)} />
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
