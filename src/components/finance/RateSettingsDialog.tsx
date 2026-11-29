import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { upsertMonthlyAdjustments } from '@/lib/finance/api'
import { formatRupiah } from '@/lib/finance/money'
import { monthlyAdjustmentsInputSchema } from '@/lib/finance/schema'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface RateSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  yearMonth: string
  monthLabel: string
  currentIncentive: number
  currentManualTax: number | null
  recapTax: number
  onSaved: () => void
}

export function RateSettingsDialog({
  open,
  onOpenChange,
  yearMonth,
  monthLabel,
  currentIncentive,
  currentManualTax,
  recapTax,
  onSaved,
}: RateSettingsDialogProps) {
  const [incentiveDraft, setIncentiveDraft] = useState<string | null>(null)
  const [taxDraft, setTaxDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const periodLabel = monthLabel || yearMonth

  const incentiveInput = incentiveDraft ?? (currentIncentive > 0 ? String(currentIncentive) : '')
  const taxInput = taxDraft ?? (currentManualTax !== null ? String(currentManualTax) : '')

  function handleOpenChange(nextOpen: boolean) {
    setIncentiveDraft(null)
    setTaxDraft(null)
    setSaveError(null)
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmedIncentive = incentiveInput.trim()
    const incentiveNumeric = trimmedIncentive === '' ? 0 : Number(trimmedIncentive)

    const trimmedTax = taxInput.trim()
    const taxNumeric = trimmedTax === '' ? null : Number(trimmedTax)

    const parsed = monthlyAdjustmentsInputSchema.safeParse({
      periodMonth: yearMonth,
      incentive: incentiveNumeric,
      taxAmount: taxNumeric,
    })
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message || 'Nominal insentif atau pajak tidak valid.')
      return
    }

    setSaving(true)
    const result = await upsertMonthlyAdjustments(parsed.data.periodMonth, {
      incentive: parsed.data.incentive,
      taxAmount: parsed.data.taxAmount,
    })
    setSaving(false)
    if (!result.success) {
      setSaveError(result.error)
      return
    }
    setIncentiveDraft(null)
    setTaxDraft(null)
    setSaveError(null)
    toast.success(`Insentif & pajak ${periodLabel} disimpan`)
    onSaved()
    onOpenChange(false)
  }

  const taxHint =
    currentManualTax !== null
      ? `Nominal manual aktif: ${formatRupiah(currentManualTax)}. Kosongkan jika ingin kembali otomatis dari Rekapan (${formatRupiah(recapTax)}).`
      : recapTax > 0
        ? `Saat ini otomatis dari Rekapan Keuangan: ${formatRupiah(recapTax)}. Isi nominal di sini untuk menimpa khusus bulan ini.`
        : 'Masukkan nominal PPh / pajak manual untuk bulan ini (kosongkan = Rp 0).'

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Atur insentif &amp; pajak (PPh)</DialogTitle>
          <DialogDescription>
            Masukkan nominal manual Insentif dan Pajak / PPh untuk {periodLabel}. Berlaku pada mode HPP aktual maupun skenario 40%.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <FormField
            id="monthly-incentive-amount"
            label="Insentif bulan ini (Rp)"
            hint={`Saat ini: ${formatRupiah(currentIncentive)}`}
          >
            <CurrencyInput
              id="monthly-incentive-amount"
              value={incentiveInput}
              onValueChange={setIncentiveDraft}
              placeholder="Contoh: 500.000"
              disabled={saving}
              className={fieldInputClass}
            />
          </FormField>

          <FormField
            id="monthly-tax-amount"
            label="Pajak / PPh bulan ini (Rp)"
            hint={taxHint}
          >
            <CurrencyInput
              id="monthly-tax-amount"
              value={taxInput}
              onValueChange={setTaxDraft}
              placeholder={recapTax > 0 ? `Otomatis: ${formatRupiah(recapTax)}` : 'Contoh: 250.000'}
              disabled={saving}
              className={fieldInputClass}
            />
          </FormField>

          <FormAlert message={saveError} />

          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => handleOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
