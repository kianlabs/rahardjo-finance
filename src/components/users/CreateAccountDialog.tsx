import type { FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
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
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { AccountRole } from '@/lib/auth/accounts'
import { ROLE_LABELS } from './accountFormat'
import { NameFields } from './NameFields'
import { useCreateAccountForm } from './useCreateAccountForm'

interface CreateAccountDialogProps {
  open: boolean
  onClose: () => void
}

export function CreateAccountDialog({ open, onClose }: CreateAccountDialogProps) {
  const form = useCreateAccountForm(onClose)
  const { values, errors, saving } = form

  function close() {
    if (form.isSubmitting()) return
    form.reset()
    onClose()
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void form.submit()
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Tambah akun</DialogTitle>
            <DialogDescription>
              Staf masuk memakai username dan PIN 6 digit. Berikan PIN awal secara langsung.
            </DialogDescription>
          </DialogHeader>
          {form.formError && (
            <Alert variant="destructive">
              <AlertDescription>{form.formError}</AlertDescription>
            </Alert>
          )}
          <NameFields values={values} errors={errors} disabled={saving} onChange={form.setField} />
          <div className="grid gap-2">
            <Label htmlFor="account-role">Peran</Label>
            <Select
              value={values.role}
              onValueChange={(role) => form.setField('role', role as AccountRole)}
              disabled={saving}
            >
              <SelectTrigger id="account-role" className="h-11 w-full text-base md:h-9 md:text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BARISTA">{ROLE_LABELS.BARISTA}</SelectItem>
                <SelectItem value="ADMIN">{ROLE_LABELS.ADMIN}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <PinField id="account-pin" label="PIN awal" autoComplete="new-password"
            value={values.pin} error={errors.pin} disabled={saving}
            onChange={(value) => form.setField('pin', value)} />
          <PinField id="account-pin-confirm" label="Ulangi PIN" autoComplete="new-password"
            value={values.confirmPin} error={errors.confirmPin} disabled={saving}
            onChange={(value) => form.setField('confirmPin', value)} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={saving}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {saving ? 'Menyimpan…' : 'Buat akun'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
