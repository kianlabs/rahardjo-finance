import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { updateRateSetting } from '@/lib/finance/api'
import { formatPercentFromRate } from '@/lib/finance/money'
import { ratePercentSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

type RateKey = 'incentive_rate' | 'tax_rate'

interface RateSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  incentiveRate: number | null
  taxRate: number | null
  onSaved: () => void
}

const RATE_FIELDS: { key: RateKey; label: string; placeholder: string; toastLabel: string }[] = [
  { key: 'incentive_rate', label: 'Tarif insentif (%)', placeholder: 'Contoh: 5', toastLabel: 'Tarif insentif' },
  { key: 'tax_rate', label: 'Tarif pajak (%)', placeholder: 'Contoh: 10', toastLabel: 'Tarif pajak' },
]

export function RateSettingsDialog({ open, onOpenChange, incentiveRate, taxRate, onSaved }: RateSettingsDialogProps) {
  const [values, setValues] = useState<Record<RateKey, string>>({ incentive_rate: '', tax_rate: '' })
  const [savingKey, setSavingKey] = useState<RateKey | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const current: Record<RateKey, number | null> = { incentive_rate: incentiveRate, tax_rate: taxRate }

  async function saveRate(event: FormEvent, key: RateKey, toastLabel: string) {
    event.preventDefault()
    const parsed = ratePercentSchema.safeParse(Number(values[key]))
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message || 'Tarif tidak valid.')
      return
    }
    setSavingKey(key)
    const result = await updateRateSetting(key, parsed.data)
    setSavingKey(null)
    if (!result.success) {
      setSaveError(result.error)
      return
    }
    setSaveError(null)
    toast.success(`${toastLabel} disimpan`)
    onSaved()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Atur tarif insentif dan pajak</DialogTitle>
          <DialogDescription>Persentase dipotong dari laba kotor. Pengeluaran lain tidak ikut dipotong.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          {RATE_FIELDS.map((field) => {
            const rate = current[field.key]
            const id = `rate-${field.key}`
            return (
              <form key={field.key} onSubmit={(e) => saveRate(e, field.key, field.toastLabel)} className="grid gap-2">
                <FormField
                  id={id}
                  label={field.label}
                  hint={`Saat ini: ${rate === null ? 'belum diatur' : formatPercentFromRate(rate)}`}
                >
                  <div className="flex gap-2">
                    <Input
                      id={id}
                      inputMode="decimal"
                      value={values[field.key]}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className={fieldInputClass}
                    />
                    <Button type="submit" disabled={savingKey !== null} className="h-11 md:h-9">
                      {savingKey === field.key && <Loader2 className="animate-spin" />}
                      Simpan
                    </Button>
                  </div>
                </FormField>
              </form>
            )
          })}
          <p className="text-sm text-muted-foreground">
            Tarif berlaku untuk semua bulan; mengubahnya menghitung ulang bulan sebelumnya.
          </p>
          <FormAlert message={saveError} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
