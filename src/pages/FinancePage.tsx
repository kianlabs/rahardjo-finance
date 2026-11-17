import { useState, type FormEvent } from 'react'

import { Card } from '../components/common/Card'
import { updateRateSetting } from '../lib/finance/api'
import { formatPercentFromRate } from '../lib/finance/money'
import { ratePercentSchema } from '../lib/finance/schema'
import { buttonClass, currentYearMonth, inputClass } from '../lib/finance/presentation'
import { Field, FinanceSummary, FormError } from '../lib/finance/ui'
import { useMonthClose } from '../lib/finance/useMonthClose'
import { formatMonthIndonesian } from '../lib/monthly/dateUtils'

export function FinancePage() {
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const { data, error, isLoading, reload } = useMonthClose(yearMonth)
  const [incentivePercent, setIncentivePercent] = useState('')
  const [taxPercent, setTaxPercent] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  async function saveRate(event: FormEvent, key: 'incentive_rate' | 'tax_rate', raw: string) {
    event.preventDefault()
    const parsed = ratePercentSchema.safeParse(Number(raw))
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message || 'Tarif tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await updateRateSetting(key, parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setSaveError(result.error)
      return
    }
    setSaveError(null)
    reload()
  }

  const incentiveRate = data?.pnl.incentiveRate
  const taxRate = data?.pnl.taxRate

  return (
    <div className="space-y-6">
      <Card title="Laba rugi bulan ini" subtitle={monthLabel}>
        {isLoading && <p className="text-xs text-coffee-600">Memuat laba rugi...</p>}
        <FormError message={error} />
        {data && <FinanceSummary pnl={data.pnl} monthLabel={monthLabel} />}
      </Card>

      <Card title="Tarif insentif dan pajak" subtitle="Persentase dari laba kotor. Nilai awal 5% dan 10% dapat diubah admin.">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <form onSubmit={(event) => saveRate(event, 'incentive_rate', incentivePercent)} className="space-y-2">
            <Field label={`Insentif saat ini: ${incentiveRate === null || incentiveRate === undefined ? 'belum ada' : formatPercentFromRate(incentiveRate)}`}>
              <input
                inputMode="decimal"
                value={incentivePercent}
                onChange={(event) => setIncentivePercent(event.target.value)}
                className={inputClass}
                placeholder="5"
              />
            </Field>
            <button type="submit" className={buttonClass} disabled={isSaving}>
              Simpan insentif
            </button>
          </form>
          <form onSubmit={(event) => saveRate(event, 'tax_rate', taxPercent)} className="space-y-2">
            <Field label={`Pajak saat ini: ${taxRate === null || taxRate === undefined ? 'belum ada' : formatPercentFromRate(taxRate)}`}>
              <input
                inputMode="decimal"
                value={taxPercent}
                onChange={(event) => setTaxPercent(event.target.value)}
                className={inputClass}
                placeholder="10"
              />
            </Field>
            <button type="submit" className={buttonClass} disabled={isSaving}>
              Simpan pajak
            </button>
          </form>
        </div>
        <div className="mt-3">
          <FormError message={saveError} />
        </div>
      </Card>
    </div>
  )
}
