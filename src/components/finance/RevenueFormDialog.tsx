import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatRupiah } from '@/lib/finance/money'
import {
  calculateNettIncome,
  createMonthlyRevenue,
  currentJakartaYearMonth,
  hasDuplicatePeriodMonth,
  monthlyRevenueInputSchema,
  parseRevenueFieldInput,
  updateMonthlyRevenue,
  type MonthlyRevenueRow,
} from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface RevenueFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: MonthlyRevenueRow | null
  existingRows: MonthlyRevenueRow[]
  onSaved: () => void
}

function initialAmount(value: number | undefined): string {
  return value === undefined ? '0' : String(value)
}

export function RevenueFormDialog({
  open,
  onOpenChange,
  editing,
  existingRows,
  onSaved,
}: RevenueFormDialogProps) {
  const [periodMonth, setPeriodMonth] = useState(() => editing?.periodMonth ?? currentJakartaYearMonth())
  const [omzetMoka, setOmzetMoka] = useState(() => initialAmount(editing?.omzetMoka))
  const [tax, setTax] = useState(() => initialAmount(editing?.tax))
  const [gofood, setGofood] = useState(() => initialAmount(editing?.gofood))
  const [shopeeFood, setShopeeFood] = useState(() => initialAmount(editing?.shopeeFood))
  const [notes, setNotes] = useState(() => editing?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const parsedOmzetMoka = parseRevenueFieldInput(omzetMoka)
  const parsedTax = parseRevenueFieldInput(tax)
  const parsedGofood = parseRevenueFieldInput(gofood)
  const parsedShopeeFood = parseRevenueFieldInput(shopeeFood)

  const previewValid =
    Number.isFinite(parsedOmzetMoka) &&
    parsedOmzetMoka >= 0 &&
    Number.isFinite(parsedTax) &&
    parsedTax >= 0 &&
    Number.isFinite(parsedGofood) &&
    parsedGofood >= 0 &&
    Number.isFinite(parsedShopeeFood) &&
    parsedShopeeFood >= 0

  const computedNettIncome = previewValid
    ? calculateNettIncome({
        omzetMoka: parsedOmzetMoka,
        tax: parsedTax,
        gofood: parsedGofood,
        shopeeFood: parsedShopeeFood,
      })
    : null

  function handleOpenChange(nextOpen: boolean) {
    if (isSaving) return
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const parsed = monthlyRevenueInputSchema.safeParse({
      periodMonth,
      omzetMoka: parsedOmzetMoka,
      tax: parsedTax,
      gofood: parsedGofood,
      shopeeFood: parsedShopeeFood,
      notes,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Data pendapatan tidak valid.')
      return
    }

    if (hasDuplicatePeriodMonth(existingRows, parsed.data.periodMonth, editing?.id)) {
      setError(
        `Pendapatan untuk ${formatMonthIndonesian(parsed.data.periodMonth)} sudah tercatat. Pilih bulan lain atau edit data yang ada.`,
      )
      return
    }

    setIsSaving(true)
    const result = editing
      ? await updateMonthlyRevenue(editing.id, parsed.data)
      : await createMonthlyRevenue(parsed.data)
    setIsSaving(false)

    if (!result.success) {
      setError(result.error)
      return
    }

    setError(null)
    toast.success(
      editing
        ? `Pendapatan ${formatMonthIndonesian(parsed.data.periodMonth)} diperbarui`
        : `Pendapatan ${formatMonthIndonesian(parsed.data.periodMonth)} disimpan`,
    )
    onOpenChange(false)
    onSaved()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Edit Pendapatan Bulanan' : 'Tambah Pendapatan Bulanan'}
          </DialogTitle>
          <DialogDescription>
            Satu catatan per bulan. Nett Income dihitung otomatis dari jumlah keempat komponen pendapatan.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4">
          <FormField
            id="revenue-period"
            label="Periode Bulan"
            required
            hint={periodMonth ? `Periode: ${formatMonthIndonesian(periodMonth)}` : undefined}
          >
            <Input
              id="revenue-period"
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              disabled={isSaving}
              className={fieldInputClass}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="revenue-omzet-moka" label="Omzet Moka (Rp)" required>
              <Input
                id="revenue-omzet-moka"
                inputMode="decimal"
                value={omzetMoka}
                onChange={(e) => setOmzetMoka(e.target.value)}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField id="revenue-tax" label="Tax (Rp)" required>
              <Input
                id="revenue-tax"
                inputMode="decimal"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField id="revenue-gofood" label="GoFood (Rp)" required>
              <Input
                id="revenue-gofood"
                inputMode="decimal"
                value={gofood}
                onChange={(e) => setGofood(e.target.value)}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>

            <FormField id="revenue-shopee-food" label="Shopee Food (Rp)" required>
              <Input
                id="revenue-shopee-food"
                inputMode="decimal"
                value={shopeeFood}
                onChange={(e) => setShopeeFood(e.target.value)}
                placeholder="0"
                disabled={isSaving}
                className={fieldInputClass}
              />
            </FormField>
          </div>

          <div className="rounded-md border bg-muted/40 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-muted-foreground">
                Nett Income (Otomatis)
              </span>
              <span className="text-base font-semibold num">
                {computedNettIncome === null ? '—' : formatRupiah(computedNettIncome)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Omzet Moka + Tax + GoFood + Shopee Food
            </p>
          </div>

          <FormField id="revenue-notes" label="Catatan (opsional)">
            <Textarea
              id="revenue-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              disabled={isSaving}
              placeholder="Catatan tambahan untuk periode ini…"
              className="text-base md:text-sm"
            />
          </FormField>

          <FormAlert message={error} />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => handleOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan pendapatan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
