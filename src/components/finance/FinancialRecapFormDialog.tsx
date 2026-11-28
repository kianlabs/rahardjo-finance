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
import {
  calculateRecapMetrics,
  createDailyFinancialRecap,
  currentJakartaDate,
  dailyFinancialRecapInputSchema,
  formatProfitPercent,
  hasDuplicateEntryDate,
  parseRecapFieldInput,
  updateDailyFinancialRecap,
  type DailyFinancialRecapRow,
} from '@/lib/finance/financialRecap'
import { formatRupiah } from '@/lib/finance/money'
import { fieldInputClass, FormAlert, FormField } from './formParts'

interface FinancialRecapFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: DailyFinancialRecapRow | null
  existingRows: DailyFinancialRecapRow[]
  defaultDate?: string
  onSaved: () => void
}

function initialAmount(value: number | undefined): string {
  return value === undefined ? '0' : String(value)
}

export function FinancialRecapFormDialog({
  open,
  onOpenChange,
  editing,
  existingRows,
  defaultDate,
  onSaved,
}: FinancialRecapFormDialogProps) {
  const [entryDate, setEntryDate] = useState(
    () => editing?.entryDate ?? defaultDate ?? currentJakartaDate(),
  )
  const [omzetMoka, setOmzetMoka] = useState(() => initialAmount(editing?.omzetMoka))
  const [tax, setTax] = useState(() => initialAmount(editing?.tax))
  const [gofood, setGofood] = useState(() => initialAmount(editing?.gofood))
  const [shopeeFood, setShopeeFood] = useState(() => initialAmount(editing?.shopeeFood))
  const [saldoCash, setSaldoCash] = useState(() => initialAmount(editing?.saldoCash))
  const [expenseListrikAir, setExpenseListrikAir] = useState(() =>
    initialAmount(editing?.expenseListrikAir),
  )
  const [expenseWifi, setExpenseWifi] = useState(() => initialAmount(editing?.expenseWifi))
  const [expenseOperasional, setExpenseOperasional] = useState(() =>
    initialAmount(editing?.expenseOperasional),
  )
  const [expenseIuran, setExpenseIuran] = useState(() => initialAmount(editing?.expenseIuran))
  const [expenseGaji, setExpenseGaji] = useState(() => initialAmount(editing?.expenseGaji))
  const [expensePajak, setExpensePajak] = useState(() => initialAmount(editing?.expensePajak))
  const [notes, setNotes] = useState(() => editing?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const parsedValues = {
    omzetMoka: parseRecapFieldInput(omzetMoka),
    tax: parseRecapFieldInput(tax),
    gofood: parseRecapFieldInput(gofood),
    shopeeFood: parseRecapFieldInput(shopeeFood),
    saldoCash: parseRecapFieldInput(saldoCash),
    expenseListrikAir: parseRecapFieldInput(expenseListrikAir),
    expenseWifi: parseRecapFieldInput(expenseWifi),
    expenseOperasional: parseRecapFieldInput(expenseOperasional),
    expenseIuran: parseRecapFieldInput(expenseIuran),
    expenseGaji: parseRecapFieldInput(expenseGaji),
    expensePajak: parseRecapFieldInput(expensePajak),
  }

  const allPreviewValid = Object.values(parsedValues).every(
    (v) => Number.isFinite(v) && v >= 0,
  )

  const preview = allPreviewValid ? calculateRecapMetrics(parsedValues) : null

  function handleOpenChange(nextOpen: boolean) {
    if (isSaving) return
    onOpenChange(nextOpen)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const parsed = dailyFinancialRecapInputSchema.safeParse({
      entryDate,
      ...parsedValues,
      notes,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Data rekapan harian tidak valid.')
      return
    }

    if (hasDuplicateEntryDate(existingRows, parsed.data.entryDate, editing?.id)) {
      setError(
        `Input harian untuk tanggal ${parsed.data.entryDate} sudah tercatat. Pilih tanggal lain atau edit data yang ada.`,
      )
      return
    }

    setIsSaving(true)
    const result = editing
      ? await updateDailyFinancialRecap(editing.id, parsed.data)
      : await createDailyFinancialRecap(parsed.data)
    setIsSaving(false)

    if (!result.success) {
      setError(result.error)
      return
    }

    setError(null)
    toast.success(
      editing
        ? `Rekapan tanggal ${parsed.data.entryDate} diperbarui`
        : `Rekapan tanggal ${parsed.data.entryDate} disimpan`,
    )
    onOpenChange(false)
    onSaved()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Edit Input Harian Rekapan Keuangan' : 'Tambah Input Harian Rekapan Keuangan'}
          </DialogTitle>
          <DialogDescription>
            Satu catatan per tanggal. Rekap bulanan otomatis dihitung memakai rumus Desember
            (Nett = Omzet - Tax + GoFood + Shopee Food; Pengeluaran termasuk Operasional).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4">
          <FormField id="recap-date" label="Tanggal" required>
            <Input
              id="recap-date"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              disabled={isSaving}
              className={fieldInputClass}
            />
          </FormField>

          <div className="grid gap-3">
            <p className="text-sm font-medium">Pendapatan Harian</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="recap-omzet-moka" label="Omzet Moka (Rp)" required>
                <Input
                  id="recap-omzet-moka"
                  inputMode="decimal"
                  value={omzetMoka}
                  onChange={(e) => setOmzetMoka(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-tax" label="Tax (Rp)" required>
                <Input
                  id="recap-tax"
                  inputMode="decimal"
                  value={tax}
                  onChange={(e) => setTax(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-gofood" label="GoFood (Rp)" required>
                <Input
                  id="recap-gofood"
                  inputMode="decimal"
                  value={gofood}
                  onChange={(e) => setGofood(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-shopee-food" label="Shopee Food (Rp)" required>
                <Input
                  id="recap-shopee-food"
                  inputMode="decimal"
                  value={shopeeFood}
                  onChange={(e) => setShopeeFood(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>
            </div>
          </div>

          <div className="grid gap-3">
            <p className="text-sm font-medium">Pengeluaran Harian (Termasuk Operasional)</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <FormField id="recap-exp-listrik" label="Listrik/Air (Rp)">
                <Input
                  id="recap-exp-listrik"
                  inputMode="decimal"
                  value={expenseListrikAir}
                  onChange={(e) => setExpenseListrikAir(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-wifi" label="Wifi (Rp)">
                <Input
                  id="recap-exp-wifi"
                  inputMode="decimal"
                  value={expenseWifi}
                  onChange={(e) => setExpenseWifi(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-operasional" label="Operasional (Rp)">
                <Input
                  id="recap-exp-operasional"
                  inputMode="decimal"
                  value={expenseOperasional}
                  onChange={(e) => setExpenseOperasional(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-iuran" label="Iuran (Rp)">
                <Input
                  id="recap-exp-iuran"
                  inputMode="decimal"
                  value={expenseIuran}
                  onChange={(e) => setExpenseIuran(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-gaji" label="Gaji (Rp)">
                <Input
                  id="recap-exp-gaji"
                  inputMode="decimal"
                  value={expenseGaji}
                  onChange={(e) => setExpenseGaji(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-pajak" label="Pajak (Rp)">
                <Input
                  id="recap-exp-pajak"
                  inputMode="decimal"
                  value={expensePajak}
                  onChange={(e) => setExpensePajak(e.target.value)}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>
            </div>
          </div>

          <FormField
            id="recap-saldo-cash"
            label="Saldo Uang Cash (Rp)"
            required
            hint="Ketik manual sesuai uang cash fisik (bukan rumus otomatis)."
          >
            <Input
              id="recap-saldo-cash"
              inputMode="decimal"
              value={saldoCash}
              onChange={(e) => setSaldoCash(e.target.value)}
              placeholder="0"
              disabled={isSaving}
              className={fieldInputClass}
            />
          </FormField>

          <div className="grid gap-2 rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Nett Income (Omzet - Tax + GoFood + Shopee)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.nettIncome) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Total Pengeluaran (termasuk Operasional)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.totalPengeluaran) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Laba / Cash Balancing (Nett - Pengeluaran)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.laba) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Selisih Cash Balancing (Cash Balancing - Saldo Cash)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.selisihCashBalancing) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Presentase Profit (Laba / Nett)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatProfitPercent(preview.presentaseProfit) : '—'}
              </span>
            </div>
          </div>

          <FormField id="recap-notes" label="Catatan (opsional)">
            <Textarea
              id="recap-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              disabled={isSaving}
              placeholder="Catatan tambahan untuk tanggal ini…"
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
              {isSaving ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan rekapan'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
