import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { upsertMonthlyIncentive } from '@/lib/finance/api'
import { formatRupiah } from '@/lib/finance/money'
import { monthlyIncentiveInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface RateSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  yearMonth: string
  monthLabel: string
  currentIncentive: number
  onSaved: () => void
}

export function RateSettingsDialog({
  open,
  onOpenChange,
  yearMonth,
  monthLabel,
  currentIncentive,
  onSaved,
}: RateSettingsDialogProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const periodLabel = monthLabel || yearMonth
  const amountInput = draft ?? (currentIncentive > 0 ? String(currentIncentive) : '')

  function handleOpenChange(nextOpen: boolean) {
    setDraft(null)
    setSaveError(null)
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = amountInput.trim()
    const numeric = trimmed === '' ? 0 : Number(trimmed)
    const parsed = monthlyIncentiveInputSchema.safeParse({
      periodMonth: yearMonth,
      amount: numeric,
    })
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message || 'Nominal insentif tidak valid.')
      return
    }

    setSaving(true)
    const result = await upsertMonthlyIncentive(parsed.data.periodMonth, parsed.data.amount)
    setSaving(false)
    if (!result.success) {
      setSaveError(result.error)
      return
    }
    setDraft(null)
    setSaveError(null)
    toast.success(`Insentif ${periodLabel} disimpan`)
    onSaved()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Atur insentif bulan ini</DialogTitle>
          <DialogDescription>
            Masukkan nominal insentif manual untuk {periodLabel}. Jika kosong atau 0, insentif dihitung Rp 0.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <FormField
            id="monthly-incentive-amount"
            label="Insentif bulan ini (Rp)"
            hint={`Saat ini: ${formatRupiah(currentIncentive)}`}
          >
            <div className="flex gap-2">
              <Input
                id="monthly-incentive-amount"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Contoh: 500000"
                className={fieldInputClass}
              />
              <Button type="submit" disabled={saving} className="h-11 md:h-9">
                {saving && <Loader2 className="animate-spin" />}
                Simpan
              </Button>
            </div>
          </FormField>
          <p className="text-sm text-muted-foreground">
            Berlaku khusus untuk {periodLabel} pada mode HPP aktual maupun skenario 40%. Pajak tetap diambil dari input Rekapan Keuangan.
          </p>
          <FormAlert message={saveError} />
        </form>
      </DialogContent>
    </Dialog>
  )
}
