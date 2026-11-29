import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { CurrencyInput } from '@/components/ui/currency-input'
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
import { cn } from '@/lib/utils'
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
  const [expenseOperasional, setExpenseOperasional] = useState(() =>
    initialAmount(editing?.expenseOperasional),
  )
  const [expenseListrikAir, setExpenseListrikAir] = useState(() =>
    initialAmount(editing?.expenseListrikAir),
  )
  const [expenseWifi, setExpenseWifi] = useState(() => initialAmount(editing?.expenseWifi))
  const [expensePajak, setExpensePajak] = useState(() => initialAmount(editing?.expensePajak))
  const [expenseIuran, setExpenseIuran] = useState(() => initialAmount(editing?.expenseIuran))
  const [expenseGaji, setExpenseGaji] = useState(() => initialAmount(editing?.expenseGaji))
  const [expenseSewa, setExpenseSewa] = useState(() => initialAmount(editing?.expenseSewa))
  const [saldoCash, setSaldoCash] = useState(() => initialAmount(editing?.saldoCash))
  const [notes, setNotes] = useState(() => editing?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const parsedValues = {
    omzetMoka: parseRecapFieldInput(omzetMoka),
    tax: parseRecapFieldInput(tax),
    gofood: parseRecapFieldInput(gofood),
    shopeeFood: parseRecapFieldInput(shopeeFood),
    expenseOperasional: parseRecapFieldInput(expenseOperasional),
    expenseListrikAir: parseRecapFieldInput(expenseListrikAir),
    expenseWifi: parseRecapFieldInput(expenseWifi),
    expensePajak: parseRecapFieldInput(expensePajak),
    expenseIuran: parseRecapFieldInput(expenseIuran),
    expenseGaji: parseRecapFieldInput(expenseGaji),
    expenseSewa: parseRecapFieldInput(expenseSewa),
    saldoCash: parseRecapFieldInput(saldoCash),
  }

  const allPreviewValid = Object.values(parsedValues).every(
    (v) => Number.isFinite(v) && v >= 0,
  )

  const preview = allPreviewValid ? calculateRecapMetrics(parsedValues) : null

  function handleOpenChange(nextOpen: boolean) {
    if (isSaving) return
    onOpenChange(nextOpen)
  }

  function nextDateString(isoDate: string): string {
    const [y, m, d] = isoDate.split('-').map(Number)
    if (!y || !m || !d) return isoDate
    const next = new Date(Date.UTC(y, m - 1, d + 1))
    const ny = next.getUTCFullYear()
    const nm = String(next.getUTCMonth() + 1).padStart(2, '0')
    const nd = String(next.getUTCDate()).padStart(2, '0')
    return `${ny}-${nm}-${nd}`
  }

  async function saveRecap(keepOpen: boolean) {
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
    onSaved()
    if (keepOpen && !editing) {
      setEntryDate(nextDateString(parsed.data.entryDate))
      setOmzetMoka('0')
      setTax('0')
      setGofood('0')
      setShopeeFood('0')
      setExpenseOperasional('0')
      setExpenseListrikAir('0')
      setExpenseWifi('0')
      setExpensePajak('0')
      setExpenseIuran('0')
      setExpenseGaji('0')
      setExpenseSewa('0')
      setSaldoCash('0')
      setNotes('')
    } else {
      onOpenChange(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    await saveRecap(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing ? 'Edit Input Harian Rekapan Keuangan' : 'Tambah Input Harian Rekapan Keuangan'}
          </DialogTitle>
          <DialogDescription>
            Satu catatan per tanggal mengikuti urutan kolom sheet. Nett Income, Total Pengeluaran,
            Laba, Cash Balancing, Selisih, dan Presentase Profit dihitung otomatis.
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
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <FormField id="recap-omzet-moka" label="Omzet Moka (Rp)" required>
                <CurrencyInput
                  id="recap-omzet-moka"
                  value={omzetMoka}
                  onValueChange={setOmzetMoka}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField
                id="recap-tax"
                label="Tax Moka / PB1 (Rp)"
                required
                hint="Khusus PB1 titipan pelanggan di Omzet Moka (memotong Nett Income)."
              >
                <CurrencyInput
                  id="recap-tax"
                  value={tax}
                  onValueChange={setTax}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-gofood" label="GoFood (Rp)" required>
                <CurrencyInput
                  id="recap-gofood"
                  value={gofood}
                  onValueChange={setGofood}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-shopee-food" label="Shopee Food (Rp)" required>
                <CurrencyInput
                  id="recap-shopee-food"
                  value={shopeeFood}
                  onValueChange={setShopeeFood}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">
                Nett Income (otomatis: Omzet Moka - Tax + GoFood + Shopee Food)
              </span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.nettIncome) : '—'}
              </span>
            </div>
          </div>

          <div className="grid gap-3">
            <p className="text-sm font-medium">Pengeluaran Harian</p>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <FormField
                id="recap-exp-operasional"
                label="Operasional Non-Bahan (Rp)"
                hint="Di luar bahan baku (bahan baku dicatat di Belanja Bulanan agar HPP tidak dobel)."
              >
                <CurrencyInput
                  id="recap-exp-operasional"
                  value={expenseOperasional}
                  onValueChange={setExpenseOperasional}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-listrik" label="Listrik/Air (Rp)">
                <CurrencyInput
                  id="recap-exp-listrik"
                  value={expenseListrikAir}
                  onValueChange={setExpenseListrikAir}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-wifi" label="My Republik (Rp)">
                <CurrencyInput
                  id="recap-exp-wifi"
                  value={expenseWifi}
                  onValueChange={setExpenseWifi}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField
                id="recap-exp-pajak"
                label="Pajak Pemilik / PPh (Rp)"
                hint="Khusus PPh UMKM / pajak pemilik (jangan isi ulang PB1 Moka)."
              >
                <CurrencyInput
                  id="recap-exp-pajak"
                  value={expensePajak}
                  onValueChange={setExpensePajak}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-iuran" label="Iuran (Rp)">
                <CurrencyInput
                  id="recap-exp-iuran"
                  value={expenseIuran}
                  onValueChange={setExpenseIuran}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-gaji" label="Gaji (Rp)">
                <CurrencyInput
                  id="recap-exp-gaji"
                  value={expenseGaji}
                  onValueChange={setExpenseGaji}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>

              <FormField id="recap-exp-sewa" label="Sewa Tempat (Rp)">
                <CurrencyInput
                  id="recap-exp-sewa"
                  value={expenseSewa}
                  onValueChange={setExpenseSewa}
                  placeholder="0"
                  disabled={isSaving}
                  className={fieldInputClass}
                />
              </FormField>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Total Pengeluaran (otomatis)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.totalPengeluaran) : '—'}
              </span>
            </div>
          </div>

          <FormField
            id="recap-saldo-cash"
            label="Saldo Uang Cash (Rp)"
            required
            hint="Ketik manual sesuai uang cash fisik (bukan rumus otomatis)."
          >
            <CurrencyInput
              id="recap-saldo-cash"
              value={saldoCash}
              onValueChange={setSaldoCash}
              placeholder="0"
              disabled={isSaving}
              className={fieldInputClass}
            />
          </FormField>

          <div className="grid gap-2 rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Surplus Kas (otomatis: Nett Income − Total Pengeluaran, sebelum HPP)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.laba) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Cash Balancing (otomatis)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.cashBalancing) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Selisih (otomatis: Cash Balancing − Saldo Uang Cash)</span>
              <span className="font-semibold tabular-nums">
                {preview ? formatRupiah(preview.selisihCashBalancing) : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Rasio Surplus Kas (otomatis: Surplus Kas ÷ Nett Income)</span>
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

          <div
            data-testid="recap-live-summary"
            className="sticky bottom-0 z-10 -mx-6 -mb-6 grid gap-3 border-t bg-background/95 px-6 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85"
          >
            <div className="grid grid-cols-3 gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm">
              <div className="grid gap-0.5">
                <span className="text-[11px] font-medium text-muted-foreground">Nett Income</span>
                <span className="font-semibold tabular-nums">
                  {preview ? formatRupiah(preview.nettIncome) : '—'}
                </span>
              </div>
              <div className="grid gap-0.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Total Pengeluaran
                </span>
                <span className="font-semibold tabular-nums">
                  {preview ? formatRupiah(preview.totalPengeluaran) : '—'}
                </span>
              </div>
              <div className="grid gap-0.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Surplus Kas (Sebelum HPP)
                </span>
                <span
                  className={cn(
                    'font-semibold tabular-nums',
                    preview && preview.laba < 0 && 'text-destructive',
                    preview && preview.laba > 0 && 'text-success-foreground',
                  )}
                >
                  {preview ? formatRupiah(preview.laba) : '—'}
                </span>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSaving}
                onClick={() => handleOpenChange(false)}
              >
                Batal
              </Button>
              {!editing && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isSaving}
                  onClick={() => void saveRecap(true)}
                >
                  Simpan &amp; Tambah Lagi
                </Button>
              )}
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="animate-spin" />}
                {isSaving ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan rekapan'}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
