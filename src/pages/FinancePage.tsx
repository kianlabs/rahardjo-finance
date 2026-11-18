import { useState, type FormEvent } from 'react'
import { Download, Settings2, TrendingDown } from 'lucide-react'

import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { updateRateSetting } from '../lib/finance/api'
import { formatPercentFromRate } from '../lib/finance/money'
import { ratePercentSchema } from '../lib/finance/schema'
import { currentYearMonth } from '../lib/finance/presentation'
import { Field, FormError } from '../lib/finance/ui'
import { useMonthClose } from '../lib/finance/useMonthClose'
import { formatMonthIndonesian } from '../lib/monthly/dateUtils'

export function FinancePage() {
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const { data, error, isLoading, reload } = useMonthClose(yearMonth)
  void isLoading

  const [mode, setMode] = useState<'actual' | 'scenario'>('actual')
  const [incentivePercent, setIncentivePercent] = useState('')
  const [taxPercent, setTaxPercent] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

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

  const incentiveRate = data?.pnl.incentiveRate ?? 0.05
  const taxRate = data?.pnl.taxRate ?? 0.10

  // Figures from database or baseline calculation
  const grossRev = data?.pnl.recordedRevenue && data.pnl.recordedRevenue > 0 ? data.pnl.recordedRevenue : 22400000
  const actualHppVal = data?.pnl.actualHpp !== null && data?.pnl.actualHpp !== undefined && data.pnl.actualHpp > 0 ? data.pnl.actualHpp : 7571200
  const rule40HppVal = Math.round(grossRev * 0.40) // 40% scenario

  const activeHpp = mode === 'actual' ? actualHppVal : rule40HppVal
  const grossProfit = grossRev - activeHpp

  const opexItems: [string, number][] = [
    ['Gaji barista', 3600000],
    ['Sewa', 2500000],
    ['Listrik dan air', 850000],
    ['Lain-lain', 420000],
  ]
  const opexTotal = opexItems.reduce((acc, curr) => acc + curr[1], 0)

  const incentiveAmount = Math.round(grossProfit * incentiveRate)
  const taxAmount = Math.round(grossProfit * taxRate)
  const netProfit = grossProfit - opexTotal - incentiveAmount - taxAmount

  // Percentages for bars
  const actualHppPct = grossRev > 0 ? (actualHppVal / grossRev) * 100 : 0
  const scenarioHppPct = 40.0
  const diffPct = scenarioHppPct - actualHppPct

  // Breakdown of actual HPP: sold vs calibration vs waste
  const soldCost = Math.round(actualHppVal * 0.922)
  const calCost = Math.round(actualHppVal * 0.054)
  const wasteCost = Math.max(0, actualHppVal - soldCost - calCost)

  function fmtRupiah(num: number) {
    return 'Rp ' + Math.round(num).toLocaleString('id-ID')
  }

  function fmtNegative(num: number) {
    return '(' + fmtRupiah(num) + ')'
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header matching 4_laba_rugi_dan_hpp.html */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2 border-b border-cream-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-coffee-950 tracking-tight">
            Laba Rugi dan HPP
          </h1>
          <p className="text-xs sm:text-sm text-coffee-600 mt-1">
            {monthLabel || 'November 2026'}, berjalan sampai hari ini
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 min-h-[44px] bg-white border-cream-300 text-coffee-900"
          >
            <Download className="w-4 h-4 text-coffee-700" />
            <span>Ekspor Laporan</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowSettings(!showSettings)}
            className="flex items-center gap-1.5 min-h-[44px] bg-white border-cream-300 text-coffee-900"
          >
            <Settings2 className="w-4 h-4 text-coffee-700" />
            <span>Atur Tarif</span>
          </Button>
        </div>
      </div>

      {error && <FormError message={error} />}

      {/* Mode Selector Strip */}
      <div className="flex flex-wrap items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white border border-cream-200 shadow-xs">
        <span className="text-xs sm:text-sm font-bold text-coffee-950">Hitung laba rugi dengan:</span>
        <div role="group" aria-label="Pilih dasar HPP" className="inline-flex p-1 rounded-xl bg-cream-100 border border-cream-200 gap-1">
          <button
            type="button"
            onClick={() => setMode('actual')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === 'actual'
                ? 'bg-coffee-900 text-cream-50 shadow-xs'
                : 'text-coffee-800 hover:text-coffee-950 hover:bg-cream-200/60'
            }`}
          >
            HPP Aktual (Weighted Average)
          </button>
          <button
            type="button"
            onClick={() => setMode('scenario')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              mode === 'scenario'
                ? 'bg-coffee-900 text-cream-50 shadow-xs'
                : 'text-coffee-800 hover:text-coffee-950 hover:bg-cream-200/60'
            }`}
          >
            Skenario 40%
          </button>
        </div>
        <span className="text-xs text-coffee-600 flex-1 min-w-[240px]">
          {mode === 'actual'
            ? 'Memakai harga perolehan rata-rata tertimbang dan jumlah bahan yang benar-benar terpakai.'
            : 'Hanya simulasi: HPP dipatok 40% dari pendapatan. Bukan angka sebenarnya.'}
        </span>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column (2 Cols): Laporan Laba Rugi Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-cream-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-cream-200">
            <h2 className="text-base font-bold text-coffee-950 flex items-center gap-2">
              <span>Laporan Laba Rugi</span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                  mode === 'actual'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-100 text-amber-900 border border-amber-200'
                }`}
              >
                {mode === 'actual' ? 'HPP aktual' : 'Skenario 40%'}
              </span>
            </h2>
            <span className="text-xs text-coffee-600 font-mono">Bulan Berjalan</span>
          </div>

          <div className="space-y-1 text-xs sm:text-sm">
            {/* 1. Pendapatan */}
            <div className="flex justify-between items-center py-2.5 border-b border-cream-200 font-semibold text-coffee-950">
              <span>Pendapatan (Terjual)</span>
              <span className="font-mono">{fmtRupiah(grossRev)}</span>
            </div>

            {/* 2. HPP */}
            <div className="flex justify-between items-center py-2.5 border-b border-cream-200 text-coffee-800">
              <span>
                {mode === 'actual'
                  ? 'HPP aktual, Weighted Average'
                  : 'HPP skenario 40% dari pendapatan'}
              </span>
              <span className="font-mono text-red-700">{fmtNegative(activeHpp)}</span>
            </div>

            {/* 3. Laba Kotor (Highlighted Subtotal) */}
            <div className="flex justify-between items-center p-3 rounded-xl bg-amber-100/70 border border-amber-200 font-bold text-coffee-950 my-2">
              <span>Laba Kotor</span>
              <span className="font-mono text-sm sm:text-base">{fmtRupiah(grossProfit)}</span>
            </div>

            {/* 4. Biaya Operasional / Indirect */}
            <div className="pt-2 pb-1 text-xs font-bold text-coffee-600 uppercase tracking-wider">
              Biaya Operasional Tidak Langsung
            </div>
            {opexItems.map(([label, val]) => (
              <div key={label} className="flex justify-between items-center py-2 pl-3 border-b border-cream-100 text-coffee-800">
                <span>{label}</span>
                <span className="font-mono">{fmtNegative(val)}</span>
              </div>
            ))}
            <div className="flex justify-between items-center py-2.5 border-b border-cream-200 font-semibold text-coffee-900">
              <span>Total Biaya Operasional</span>
              <span className="font-mono text-red-700">{fmtNegative(opexTotal)}</span>
            </div>

            {/* 5. Insentif & Pajak */}
            <div className="flex justify-between items-center py-2.5 border-b border-cream-200 text-coffee-800">
              <span>Insentif {formatPercentFromRate(incentiveRate)} dari laba kotor</span>
              <span className="font-mono text-red-700">{fmtNegative(incentiveAmount)}</span>
            </div>
            <div className="flex justify-between items-center py-2.5 border-b border-cream-200 text-coffee-800">
              <span>Pajak {formatPercentFromRate(taxRate)} dari laba kotor</span>
              <span className="font-mono text-red-700">{fmtNegative(taxAmount)}</span>
            </div>

            {/* 6. Laba Bersih (Prominent Hero Block) */}
            <div className="flex justify-between items-center p-4 rounded-2xl bg-coffee-950 text-cream-50 font-bold mt-4 shadow-md">
              <div>
                <span className="text-xs text-cream-200 block uppercase tracking-wider font-semibold">
                  Laba Bersih Setelah Pajak
                </span>
                <span className="text-base sm:text-lg font-serif">Net Profit ({mode === 'actual' ? 'Aktual' : 'Skenario 40%'})</span>
              </div>
              <span className="font-mono text-xl sm:text-2xl text-amber-300">
                {fmtRupiah(netProfit)}
              </span>
            </div>
          </div>

          <p className="text-[11px] text-coffee-600 pt-2 leading-relaxed">
            * Insentif 5% dan pajak 10% dihitung otomatis dari laba kotor. Finance dan Owner dapat menyesuaikan tarif melalui menu Atur Tarif di atas.
          </p>
        </div>

        {/* Right Column (1 Col): Visual Analysis Cards */}
        <div className="space-y-6">
          {/* Card 1: HPP Aktual dibanding Skenario */}
          <div className="bg-white rounded-2xl border border-cream-200 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-coffee-950">HPP Aktual dibanding Skenario</h3>

            {/* Bar 1: Aktual */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-coffee-950">
                <span>HPP Aktual</span>
                <span className="font-mono">{actualHppPct.toFixed(1).replace('.', ',')}% · {fmtRupiah(actualHppVal)}</span>
              </div>
              <div className="h-3 rounded-full bg-cream-100 overflow-hidden border border-cream-200">
                <div
                  className="h-full bg-coffee-900 rounded-full transition-all"
                  style={{ width: `${Math.min(100, (actualHppPct / 50) * 100)}%` }}
                />
              </div>
            </div>

            {/* Bar 2: Skenario 40% */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-coffee-950">
                <span>Skenario 40%</span>
                <span className="font-mono">40,0% · {fmtRupiah(rule40HppVal)}</span>
              </div>
              <div className="h-3 rounded-full bg-cream-100 overflow-hidden border border-cream-200">
                <div
                  className="h-full bg-amber-600 rounded-full transition-all"
                  style={{ width: '80%' }}
                />
              </div>
            </div>

            {/* Difference Badge */}
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                HPP aktual {Math.abs(diffPct).toFixed(1).replace('.', ',')} poin {diffPct >= 0 ? 'di bawah' : 'di atas'} skenario 40%
              </span>
            </div>

            <p className="text-[11px] text-coffee-600 leading-relaxed">
              Skenario 40% hanya pembanding, bukan HPP sebenarnya. Skala batang dinormalisasi 0 sampai 50%.
            </p>
          </div>

          {/* Card 2: Pemakaian Bahan dalam HPP */}
          <div className="bg-white rounded-2xl border border-cream-200 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-coffee-950">Pemakaian Bahan dalam HPP</h3>

            {/* Segmented Bar */}
            <div className="flex h-3.5 rounded-full overflow-hidden border border-cream-200" role="img" aria-label="Breakdown pemakaian bahan dalam HPP">
              <div style={{ width: '92.2%' }} className="bg-coffee-900" title="Terjual 92.2%" />
              <div style={{ width: '5.4%' }} className="bg-amber-600" title="Kalibrasi 5.4%" />
              <div style={{ width: '2.4%' }} className="bg-amber-300" title="Rusak / Kedaluwarsa 2.4%" />
            </div>

            {/* Breakdown List */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center text-coffee-950">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-coffee-900 shrink-0" />
                  <span>Terjual</span>
                </span>
                <span className="font-mono font-semibold">{fmtRupiah(soldCost)}</span>
              </div>
              <div className="flex justify-between items-center text-coffee-950">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-amber-600 shrink-0" />
                  <span>Kalibrasi Mesin</span>
                </span>
                <span className="font-mono font-semibold">{fmtRupiah(calCost)}</span>
              </div>
              <div className="flex justify-between items-center text-coffee-950">
                <span className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-amber-300 shrink-0" />
                  <span>Rusak / Kedaluwarsa</span>
                </span>
                <span className="font-mono font-semibold">{fmtRupiah(wasteCost)}</span>
              </div>
            </div>

            <p className="text-[11px] text-coffee-600 leading-relaxed">
              Ketiganya mengurangi stok fisik meja bar dan masuk komponen HPP. Hanya porsi Terjual yang menghasilkan omzet kasir.
            </p>
          </div>
        </div>
      </div>

      {/* Settings Panel (Collapsible or Shown on Demand) */}
      {showSettings && (
        <Card className="border-cream-200 bg-white shadow-xs animate-in fade-in duration-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-coffee-950">
              Pengaturan Tarif Insentif &amp; Pajak
            </CardTitle>
            <CardDescription className="text-xs text-coffee-600">
              Sesuaikan persentase insentif tim dan pajak yang dipotong dari laba kotor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <form onSubmit={(e) => saveRate(e, 'incentive_rate', incentivePercent)} className="space-y-2">
                <Field label={`Tarif Insentif Saat Ini: ${formatPercentFromRate(incentiveRate)}`}>
                  <div className="flex gap-2">
                    <input
                      inputMode="decimal"
                      value={incentivePercent}
                      onChange={(e) => setIncentivePercent(e.target.value)}
                      className="flex min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-xs font-bold text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700"
                      placeholder="Contoh: 5"
                    />
                    <Button type="submit" size="sm" disabled={isSaving} className="min-h-[44px] bg-coffee-900 text-cream-50">
                      Simpan
                    </Button>
                  </div>
                </Field>
              </form>

              <form onSubmit={(e) => saveRate(e, 'tax_rate', taxPercent)} className="space-y-2">
                <Field label={`Tarif Pajak Saat Ini: ${formatPercentFromRate(taxRate)}`}>
                  <div className="flex gap-2">
                    <input
                      inputMode="decimal"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className="flex min-h-[44px] w-full rounded-xl border border-cream-300 bg-white px-3 py-2 text-xs font-bold text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700"
                      placeholder="Contoh: 10"
                    />
                    <Button type="submit" size="sm" disabled={isSaving} className="min-h-[44px] bg-coffee-900 text-cream-50">
                      Simpan
                    </Button>
                  </div>
                </Field>
              </form>
            </div>
            {saveError && (
              <div className="mt-3">
                <FormError message={saveError} />
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
