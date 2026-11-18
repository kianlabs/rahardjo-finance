import { useEffect, useState, type FormEvent } from 'react'
import { Download, Settings2, TrendingDown } from 'lucide-react'

import { Money } from '../components/common/Money'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState, Skeleton } from '../components/ui/states'
import { downloadCsv, exportFinanceSummaryCsv } from '../lib/export/csv'
import { listExpenses, updateRateSetting } from '../lib/finance/api'
import { formatPercentFromRate, formatRupiah } from '../lib/finance/money'
import { ratePercentSchema } from '../lib/finance/schema'
import { currentYearMonth, todayIsoDate } from '../lib/finance/presentation'
import { formatDateIndonesian } from '../lib/monthly/dateUtils'
import type { PageId } from '../types/navigation'
import { Field, FormError } from '../lib/finance/ui'
import { useMonthClose } from '../lib/finance/useMonthClose'
import { financeViewSections, type FinanceView } from '../lib/finance/view'
import { formatMonthIndonesian, getMonthDateRange } from '../lib/monthly/dateUtils'
import { useMonthlyRecap } from '../lib/monthly/useMonthlyRecap'

const EMPTY_HPP_ERROR = 'HPP tidak mengembalikan ringkasan bulan ini.'

export function FinancePage({
  onNavigate,
  view = 'pnl',
}: {
  onNavigate?: (page: PageId) => void
  view?: FinanceView
}) {
  const sections = financeViewSections(view)
  const yearMonth = currentYearMonth()
  const monthLabel = formatMonthIndonesian(yearMonth)
  const { data, error, isLoading, reload } = useMonthClose(yearMonth)
  const { items: monthlyItems, isLoading: isMonthlyLoading } = useMonthlyRecap(yearMonth)

  const [mode, setMode] = useState<'actual' | 'scenario'>('actual')
  const [incentivePercent, setIncentivePercent] = useState('')
  const [taxPercent, setTaxPercent] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [monthExpenses, setMonthExpenses] = useState<{ category: string; total: number }[]>([])

  // Rincian pengeluaran bulan ini, dikelompokkan per kategori (data asli dari tabel expenses).
  useEffect(() => {
    let cancelled = false
    async function load() {
      let range: { startDate: string; endDateExclusive: string }
      try {
        range = getMonthDateRange(yearMonth)
      } catch {
        return
      }
      const result = await listExpenses()
      if (cancelled) return
      if (!result.data) {
        setMonthExpenses([])
        return
      }
      const grouped = new Map<string, number>()
      for (const expense of result.data) {
        if (expense.expenseDate < range.startDate || expense.expenseDate >= range.endDateExclusive) continue
        grouped.set(expense.categoryName, (grouped.get(expense.categoryName) ?? 0) + expense.amount)
      }
      setMonthExpenses(
        [...grouped.entries()]
          .map(([category, total]) => ({ category, total }))
          .sort((a, b) => b.total - a.total)
      )
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [yearMonth])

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

  function handleExportCsv() {
    if (!data?.pnl) return
    const csvContent = exportFinanceSummaryCsv(data.pnl, { monthLabel, yearMonth })
    downloadCsv(`laporan-keuangan-${yearMonth}.csv`, csvContent)
  }

  // Semua angka dari database — tanpa angka contoh. null = belum bisa dihitung.
  const pnl = data?.pnl ?? null
  const grossRev = pnl?.recordedRevenue ?? 0
  const actualHppVal = pnl?.actualHpp ?? null
  const rule40HppVal = Math.round(grossRev * 0.4) // 40% scenario

  const activeHpp = mode === 'actual' ? actualHppVal : rule40HppVal
  const grossProfit =
    mode === 'actual' ? (pnl?.grossProfit ?? null) : grossRev - rule40HppVal

  const incentiveRate = pnl?.incentiveRate ?? null
  const taxRate = pnl?.taxRate ?? null
  const incentiveAmount =
    mode === 'actual'
      ? (pnl?.incentive ?? null)
      : incentiveRate !== null && grossProfit !== null
        ? Math.round(grossProfit * incentiveRate)
        : null
  const taxAmount =
    mode === 'actual'
      ? (pnl?.tax ?? null)
      : taxRate !== null && grossProfit !== null
        ? Math.round(grossProfit * taxRate)
        : null

  // Biaya operasional: rincian per kategori dari tabel expenses bulan ini.
  // Kalau rincian gagal dimuat, pakai total dari ringkasan (sumber yang sama).
  const otherExpenses = pnl?.otherExpenses ?? 0
  const opexItems = monthExpenses.length > 0
    ? monthExpenses.map((row) => [row.category, row.total] as [string, number])
    : otherExpenses > 0
      ? [['Biaya operasional tercatat', otherExpenses] as [string, number]]
      : []
  const opexTotal = opexItems.reduce((acc, curr) => acc + curr[1], 0)

  const netProfit =
    grossProfit !== null && incentiveAmount !== null && taxAmount !== null
      ? grossProfit - opexTotal - incentiveAmount - taxAmount
      : null

  // Percentages for bars
  const actualHppPct = grossRev > 0 && actualHppVal !== null ? (actualHppVal / grossRev) * 100 : 0
  const scenarioHppPct = 40.0
  const diffPct = scenarioHppPct - actualHppPct

  // Breakdown pemakaian bahan dari rekap bulanan (data asli shift bulan ini).
  const soldTotal = monthlyItems.reduce((sum, item) => sum + item.soldQty, 0)
  const calTotal = monthlyItems.reduce((sum, item) => sum + item.calibrationQty, 0)
  const wasteTotal = monthlyItems.reduce((sum, item) => sum + item.wasteQty, 0)
  const usageGrandTotal = soldTotal + calTotal + wasteTotal
  const soldPct = usageGrandTotal > 0 ? (soldTotal / usageGrandTotal) * 100 : 0
  const calPct = usageGrandTotal > 0 ? (calTotal / usageGrandTotal) * 100 : 0
  const wastePct = Math.max(0, 100 - soldPct - calPct)
  const soldCost = actualHppVal !== null ? Math.round(actualHppVal * (soldPct / 100)) : null
  const calCost = actualHppVal !== null ? Math.round(actualHppVal * (calPct / 100)) : null
  const wasteCost =
    actualHppVal !== null && soldCost !== null && calCost !== null
      ? Math.max(0, actualHppVal - soldCost - calCost)
      : null

  // Tampilkan angka rupiah ala Stripe: "Rp" lebih ringan dari nilai.
  function Amount({ value, negative = false }: { value: number | null; negative?: boolean }) {
    if (value === null) return <span className="text-coffee-600">Belum dihitung</span>
    if (negative) {
      return (
        <span>
          (<Money value={value} />)
        </span>
      )
    }
    return <Money value={value} />
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {sections.showToolbar && (
        <>
          {/* Toolbar aksi — judul halaman sudah ada di Header layout */}
      <div className="flex items-center justify-end gap-2.5 flex-wrap pb-2 border-b border-neutral-200">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={!pnl || isLoading}
          className="flex items-center gap-1.5 min-h-[44px] bg-white border-neutral-200 text-coffee-900"
        >
          <Download className="w-4 h-4 text-coffee-700" />
          <span>Ekspor Laporan</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowSettings(!showSettings)}
          className="flex items-center gap-1.5 min-h-[44px] bg-white border-neutral-200 text-coffee-900"
        >
          <Settings2 className="w-4 h-4 text-coffee-700" />
          <span>Atur Tarif</span>
        </Button>
      </div>
        </>
      )}

      {isLoading && !data && (
        <div className="space-y-6">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      )}

      {!isLoading && !data && error === EMPTY_HPP_ERROR && (
        <EmptyState
          title="Belum ada data keuangan bulan ini"
          description={`Belum ada konsumsi bahan atau omzet tercatat untuk ${monthLabel || 'bulan ini'}. Isi laporan shift terlebih dahulu, lalu kembali ke halaman ini.`}
          actionLabel="Buka Laporan Shift"
          onAction={() => onNavigate?.('shift')}
        />
      )}

      {!isLoading && !data && error !== EMPTY_HPP_ERROR && <FormError message={error} />}

      {pnl && (
        <>
          {pnl.hppStatus === 'missing_cost' && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start justify-between gap-3">
              <span>
                Ada {pnl.missingItemIds.length} bahan terpakai tanpa biaya perolehan dari penerimaan barang berstatus POSTED.
                HPP aktual belum bisa dihitung sampai biaya perolehan bahan tersebut tercatat.
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate?.('warehouse')}
                className="min-h-[36px] shrink-0 bg-white"
              >
                Lihat Gudang
              </Button>
            </div>
          )}
          {pnl.hppStatus === 'empty' && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start justify-between gap-3">
              <span>Belum ada konsumsi bahan tercatat bulan ini. HPP aktual belum bisa dihitung.</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate?.('shift')}
                className="min-h-[36px] shrink-0 bg-white"
              >
                Buka Laporan Shift
              </Button>
            </div>
          )}

          {/* Mode Selector Strip */}
          <div className="flex flex-wrap items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-white border border-neutral-200 shadow-xs">
            <span className="text-xs sm:text-sm font-bold text-coffee-950">Hitung laba rugi dengan:</span>
            <div role="group" aria-label="Pilih dasar HPP" className="inline-flex p-1 rounded-xl bg-white border border-neutral-200 gap-1">
              <button
                type="button"
                onClick={() => setMode('actual')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === 'actual'
                    ? 'bg-coffee-900 text-cream-50 shadow-xs'
                    : 'text-coffee-800 hover:text-coffee-950 hover:bg-neutral-100/60'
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
                    : 'text-coffee-800 hover:text-coffee-950 hover:bg-neutral-100/60'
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

          {/* Laba Rugi: tabel penuh. HPP & Pemakaian menampilkan kartu analisis di bawah. */}
          {sections.showPnlTable && (
            <div className="bg-white rounded-2xl border border-neutral-200 p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                <h2 className="text-base font-bold text-coffee-950 flex items-center gap-2">
                  <span>
                    {netProfit !== null
                      ? `Laba bersih bulan ini ${formatRupiah(netProfit)}`
                      : 'Laba bersih belum bisa dihitung — belum ada konsumsi bahan'}
                  </span>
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
                <span className="text-xs text-coffee-600 font-mono tabular-nums">
                  {monthLabel} · per {formatDateIndonesian(todayIsoDate())}
                </span>
              </div>

              <div className="space-y-1 text-xs sm:text-sm">
                <div className="pt-1 pb-1 text-xs font-bold text-coffee-600 uppercase tracking-wider">
                  Pendapatan
                </div>
                {/* 1. Pendapatan */}
                <div className="flex justify-between items-center py-2.5 border-b border-neutral-200 font-semibold text-coffee-950">
                  <span>Pendapatan (Terjual)</span>
                  <span className="font-mono tabular-nums">
                    <Money value={grossRev} />
                  </span>
                </div>

                {/* 2. HPP */}
                <div className="flex justify-between items-center py-2.5 border-b border-neutral-200 text-coffee-800">
                  <span>
                    {mode === 'actual'
                      ? 'HPP aktual, Weighted Average'
                      : 'HPP skenario 40% dari pendapatan'}
                  </span>
                  <span className="font-mono tabular-nums text-red-700">
                    <Amount value={activeHpp} negative />
                  </span>
                </div>

                {/* 3. Laba Kotor (Highlighted Subtotal) */}
                <div className="flex justify-between items-center p-3 rounded-xl bg-white border border-neutral-200 font-bold text-coffee-950 my-2">
                  <span>Laba Kotor</span>
                  <span className="font-mono tabular-nums text-sm sm:text-base">
                    <Amount value={grossProfit} />
                  </span>
                </div>

                {/* 4. Biaya Operasional / Indirect */}
                <div className="pt-2 pb-1 text-xs font-bold text-coffee-600 uppercase tracking-wider">
                  Biaya Operasional Tidak Langsung
                </div>
                {opexItems.length === 0 && (
                  <div className="py-2 pl-3 text-xs text-coffee-600">
                    Belum ada pengeluaran tercatat bulan ini.
                  </div>
                )}
                {opexItems.map(([label, val]) => (
                  <div key={label} className="flex justify-between items-center py-2 pl-3 border-b border-neutral-200 text-coffee-800">
                    <span>{label}</span>
                    <span className="font-mono tabular-nums">
                      <Amount value={val} negative />
                    </span>
                  </div>
                ))}
                <div className="flex justify-between items-center py-2.5 border-t-2 border-coffee-900 font-semibold text-coffee-900">
                  <span>Total Biaya Operasional</span>
                  <span className="font-mono tabular-nums text-red-700">
                    <Amount value={opexTotal} negative />
                  </span>
                </div>

                {/* 5. Insentif & Pajak */}
                <div className="flex justify-between items-center py-2.5 border-b border-neutral-200 text-coffee-800">
                  <span>
                    Insentif {incentiveRate !== null ? formatPercentFromRate(incentiveRate) : '—'} dari laba kotor
                  </span>
                  <span className="font-mono tabular-nums text-red-700">
                    <Amount value={incentiveAmount} negative />
                  </span>
                </div>
                <div className="flex justify-between items-center py-2.5 border-b border-neutral-200 text-coffee-800">
                  <span>
                    Pajak {taxRate !== null ? formatPercentFromRate(taxRate) : '—'} dari laba kotor
                  </span>
                  <span className="font-mono tabular-nums text-red-700">
                    <Amount value={taxAmount} negative />
                  </span>
                </div>

                {/* 6. Laba Bersih (Prominent Hero Block) */}
                <div className="flex justify-between items-center p-4 rounded-2xl bg-coffee-950 text-cream-50 font-bold mt-4 shadow-md">
                  <div>
                    <span className="text-xs text-cream-200 block uppercase tracking-wider font-semibold">
                      Laba Bersih Setelah Pajak
                    </span>
                    <span className="text-base sm:text-lg font-serif">Net Profit ({mode === 'actual' ? 'Aktual' : 'Skenario 40%'})</span>
                  </div>
                  <span className="font-mono tabular-nums text-xl sm:text-2xl text-amber-300">
                    <Amount value={netProfit} />
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-coffee-600 pt-2 leading-relaxed">
                {incentiveRate !== null && taxRate !== null
                  ? `* Insentif ${formatPercentFromRate(incentiveRate)} dan pajak ${formatPercentFromRate(taxRate)} dihitung otomatis dari laba kotor. Finance dan Owner dapat menyesuaikan tarif melalui menu Atur Tarif di atas.`
                  : '* Tarif insentif atau pajak belum diatur. Atur melalui menu Atur Tarif di atas.'}
              </p>
            </div>
          )}
          {sections.showHppCards && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Card 1: HPP Aktual dibanding Skenario */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-coffee-950">
                  {actualHppVal !== null
                    ? `HPP aktual ${actualHppPct.toFixed(1).replace('.', ',')}% — ${Math.abs(diffPct).toFixed(1).replace('.', ',')} poin ${diffPct >= 0 ? 'di bawah' : 'di atas'} skenario 40%`
                    : 'HPP aktual belum bisa dihitung'}
                </h3>

                {/* Bar 1: Aktual */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-coffee-950">
                    <span>HPP Aktual</span>
                    <span className="font-mono tabular-nums">
                      {actualHppVal !== null
                        ? `${actualHppPct.toFixed(1).replace('.', ',')}% · ${formatRupiah(actualHppVal)}`
                        : 'Belum dihitung'}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-white overflow-hidden border border-neutral-200">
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
                    <span className="font-mono tabular-nums">40,0% · {formatRupiah(rule40HppVal)}</span>
                  </div>
                  <div className="h-3 rounded-full bg-white overflow-hidden border border-neutral-200">
                    <div
                      className="h-full bg-amber-600 rounded-full transition-all"
                      style={{ width: '80%' }}
                    />
                  </div>
                </div>

                {/* Difference Badge */}
                {actualHppVal !== null ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                    <TrendingDown className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      HPP aktual {Math.abs(diffPct).toFixed(1).replace('.', ',')} poin {diffPct >= 0 ? 'di bawah' : 'di atas'} skenario 40%
                    </span>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-white border border-neutral-200 text-coffee-700 text-xs font-semibold space-y-2">
                    <p>HPP aktual belum bisa dihitung — belum ada data konsumsi atau biaya perolehan bulan ini.</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate?.('warehouse')}
                      className="min-h-[36px] bg-white"
                    >
                      Lihat Gudang
                    </Button>
                  </div>
                )}

                <p className="text-[11px] text-coffee-600 leading-relaxed">
                  Skenario 40% hanya pembanding, bukan HPP sebenarnya. Skala batang dinormalisasi 0 sampai 50%.
                </p>
              </div>

              {/* Card 2: Pemakaian Bahan dalam HPP */}
              <div className="bg-white rounded-2xl border border-neutral-200 p-5 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-coffee-950">
                  {usageGrandTotal > 0
                    ? `Pemakaian bulan ini — Terjual ${soldPct.toFixed(0)}% · Kalibrasi ${calPct.toFixed(0)}% · Rusak ${wastePct.toFixed(0)}%`
                    : 'Belum ada pemakaian bahan bulan ini'}
                </h3>

                {isMonthlyLoading ? (
                  <p className="text-xs text-coffee-600">Memuat data pemakaian...</p>
                ) : usageGrandTotal === 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs text-coffee-600 leading-relaxed">
                      Belum ada data pemakaian bahan bulan ini.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate?.('shift')}
                      className="min-h-[36px]"
                    >
                      Buka Laporan Shift
                    </Button>
                  </div>
                ) : (
                  <>
                    {/* Segmented Bar */}
                    <div className="flex h-3.5 rounded-full overflow-hidden border border-neutral-200" role="img" aria-label="Breakdown pemakaian bahan dalam HPP">
                      <div style={{ width: `${soldPct}%` }} className="bg-coffee-900" title={`Terjual ${soldPct.toFixed(1)}%`} />
                      <div style={{ width: `${calPct}%` }} className="bg-amber-600" title={`Kalibrasi ${calPct.toFixed(1)}%`} />
                      <div style={{ width: `${wastePct}%` }} className="bg-amber-300" title={`Rusak / Kedaluwarsa ${wastePct.toFixed(1)}%`} />
                    </div>

                    {/* Breakdown List */}
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center text-coffee-950">
                        <span className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-xs bg-coffee-900 shrink-0" />
                          <span>Terjual ({soldPct.toFixed(1).replace('.', ',')}%)</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold">
                          <Amount value={soldCost} />
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-coffee-950">
                        <span className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-xs bg-amber-600 shrink-0" />
                          <span>Kalibrasi Mesin ({calPct.toFixed(1).replace('.', ',')}%)</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold">
                          <Amount value={calCost} />
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-coffee-950">
                        <span className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-xs bg-amber-300 shrink-0" />
                          <span>Rusak / Kedaluwarsa ({wastePct.toFixed(1).replace('.', ',')}%)</span>
                        </span>
                        <span className="font-mono tabular-nums font-semibold">
                          <Amount value={wasteCost} />
                        </span>
                      </div>
                    </div>
                  </>
                )}

                <p className="text-[11px] text-coffee-600 leading-relaxed">
                  Ketiganya mengurangi stok fisik meja bar dan masuk komponen HPP. Hanya porsi Terjual yang menghasilkan omzet kasir.
                </p>
              </div>
            </div>
          )}
        </>
      )}

      {/* Settings Panel (Collapsible or Shown on Demand) */}
      {showSettings && sections.showRateSettings && (
        <Card className="border-neutral-200 bg-white shadow-xs animate-in fade-in duration-200">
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
                <Field label={`Tarif Insentif Saat Ini: ${incentiveRate !== null ? formatPercentFromRate(incentiveRate) : 'Belum diatur'}`}>
                  <div className="flex gap-2">
                    <input
                      inputMode="decimal"
                      value={incentivePercent}
                      onChange={(e) => setIncentivePercent(e.target.value)}
                      className="flex min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700"
                      placeholder="Contoh: 5"
                    />
                    <Button type="submit" size="sm" disabled={isSaving} className="min-h-[44px] bg-coffee-900 text-cream-50">
                      Simpan
                    </Button>
                  </div>
                </Field>
              </form>

              <form onSubmit={(e) => saveRate(e, 'tax_rate', taxPercent)} className="space-y-2">
                <Field label={`Tarif Pajak Saat Ini: ${taxRate !== null ? formatPercentFromRate(taxRate) : 'Belum diatur'}`}>
                  <div className="flex gap-2">
                    <input
                      inputMode="decimal"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      className="flex min-h-[44px] w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-coffee-950 focus:outline-none focus:ring-2 focus:ring-coffee-700"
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
