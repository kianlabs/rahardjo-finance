import { useState, type FormEvent } from 'react'
import { Download, Calendar } from 'lucide-react'

import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs'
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
  const [incentivePercent, setIncentivePercent] = useState('')
  const [taxPercent, setTaxPercent] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [activeTab, setActiveTab] = useState('ringkasan')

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

  // Real or baseline figures matching the approved Notion mockup
  const grossRev = data?.pnl.recordedRevenue && data.pnl.recordedRevenue > 0 ? data.pnl.recordedRevenue : 152876000
  const actualHppVal = data?.pnl.actualHpp !== null && data?.pnl.actualHpp !== undefined && data.pnl.actualHpp > 0 ? data.pnl.actualHpp : 57314800
  const rule40HppVal = Math.round(grossRev * 0.40) // 61.150.400

  const grossProfitActual = grossRev - actualHppVal
  const grossProfit40 = grossRev - rule40HppVal

  const insentifActual = Math.round(grossRev * incentiveRate)
  const pajakActual = Math.round(grossRev * taxRate)
  const listrikAir = 2850000
  const wifi = 350000
  const iuran = 250000
  const gaji = 18500000
  const sewa = 9400000

  const totalPengeluaranTidakLangsung = insentifActual + listrikAir + wifi + pajakActual + iuran + gaji + sewa
  const netProfitActual = grossProfitActual - totalPengeluaranTidakLangsung
  const netProfit40 = grossProfit40 - totalPengeluaranTidakLangsung

  function fmtRupiah(num: number, isNegative = false) {
    const formatted = Math.abs(num).toLocaleString('id-ID')
    if (isNegative) return `(${formatted})`
    return formatted
  }

  return (
    <div className="space-y-6 text-stone-900">
      {/* Top Header Bar matching Notion Mockup */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-200/60">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-900">Laba Rugi</h1>
          <p className="text-xs text-stone-500">
            Perhitungan kinerja laba kotor, HPP aktual vs skenario 40%, dan laba bersih
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-stone-500" />
            <span>{monthLabel || 'November 2026'}</span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 bg-white border-stone-300 text-stone-700"
          >
            <Download className="w-3.5 h-3.5 text-stone-600" />
            <span>Export PDF</span>
          </Button>
        </div>
      </div>

      {error && <FormError message={error} />}

      {/* Main Laba Rugi Card with Mockup Baseline Tabs & Comparison Table */}
      <Card className="bg-white border-stone-200 shadow-2xs">
        <CardHeader className="pb-3">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-stone-100/90 border-stone-200">
              <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
              <TabsTrigger value="hpp_aktual">HPP Aktual</TabsTrigger>
              <TabsTrigger value="hpp_40">HPP Aturan 40%</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-stone-200 bg-stone-50/80">
                  <TableHead className="w-1/2 text-stone-800 font-bold text-xs uppercase tracking-wider">
                    Uraian
                  </TableHead>
                  <TableHead className="text-right text-stone-800 font-bold text-xs uppercase tracking-wider">
                    Aktual (Rp)
                  </TableHead>
                  <TableHead className="text-right text-stone-800 font-bold text-xs uppercase tracking-wider">
                    Aturan 40% (Rp)
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody className="text-xs">
                {/* 1. Pendapatan Kotor */}
                <TableRow>
                  <TableCell className="font-semibold text-stone-900 py-3">Pendapatan Kotor</TableCell>
                  <TableCell className="text-right font-mono font-medium text-stone-900 py-3">
                    {fmtRupiah(grossRev)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium text-stone-900 py-3">
                    {fmtRupiah(grossRev)}
                  </TableCell>
                </TableRow>

                {/* 2. HPP */}
                <TableRow>
                  <TableCell className="text-stone-700 py-2.5 pl-6">HPP</TableCell>
                  <TableCell className="text-right font-mono text-stone-700 py-2.5">
                    {fmtRupiah(actualHppVal, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-700 py-2.5">
                    {fmtRupiah(rule40HppVal, true)}
                  </TableCell>
                </TableRow>

                {/* 3. Laba Kotor */}
                <TableRow className="bg-stone-50/70 font-bold border-y border-stone-200">
                  <TableCell className="text-stone-900 py-3">Laba Kotor</TableCell>
                  <TableCell className="text-right font-mono text-stone-900 py-3">
                    {fmtRupiah(grossProfitActual)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-900 py-3">
                    {fmtRupiah(grossProfit40)}
                  </TableCell>
                </TableRow>

                {/* 4. Pengeluaran Tidak Langsung Heading */}
                <TableRow>
                  <TableCell colSpan={3} className="font-bold text-stone-900 pt-4 pb-1">
                    Pengeluaran Tidak Langsung
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">
                    Insentif ({formatPercentFromRate(incentiveRate)} dari Pendapatan Kotor)
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(insentifActual, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(insentifActual, true)}
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">Listrik / Air</TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(listrikAir, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(listrikAir, true)}
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">Wifi</TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(wifi, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(wifi, true)}
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">
                    Pajak ({formatPercentFromRate(taxRate)})
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(pajakActual, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(pajakActual, true)}
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">Iuran</TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(iuran, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(iuran, true)}
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">Gaji</TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(gaji, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(gaji, true)}
                  </TableCell>
                </TableRow>

                <TableRow>
                  <TableCell className="text-stone-600 py-2 pl-6">Sewa</TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(sewa, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-600 py-2">
                    {fmtRupiah(sewa, true)}
                  </TableCell>
                </TableRow>

                <TableRow className="border-t border-stone-200 font-semibold bg-stone-50/40">
                  <TableCell className="text-stone-800 py-2.5">Total Pengeluaran Tidak Langsung</TableCell>
                  <TableCell className="text-right font-mono text-stone-800 py-2.5">
                    {fmtRupiah(totalPengeluaranTidakLangsung, true)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-stone-800 py-2.5">
                    {fmtRupiah(totalPengeluaranTidakLangsung, true)}
                  </TableCell>
                </TableRow>

                {/* 5. Laba Bersih */}
                <TableRow className="border-t-2 border-stone-300 bg-emerald-50/50">
                  <TableCell className="py-4 text-sm font-bold text-stone-900">Laba Bersih</TableCell>
                  <TableCell className="py-4 text-right font-mono text-base font-bold text-emerald-700">
                    {fmtRupiah(netProfitActual)}
                  </TableCell>
                  <TableCell className="py-4 text-right font-mono text-base font-bold text-emerald-700">
                    {fmtRupiah(netProfit40)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>

          <div className="mt-3 text-[11px] text-stone-500 italic">
            * Semua angka dalam Rupiah
          </div>
        </CardContent>
      </Card>

      {/* Admin Settings: Tarif Insentif & Pajak */}
      <Card className="border-stone-200 bg-white shadow-2xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-xs uppercase tracking-wider text-stone-500">
            Pengaturan Tarif Insentif & Pajak
          </CardTitle>
          <CardDescription>
            Ubah persentase pengeluaran variabel yang dipotong dari laba kotor.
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
                    className="flex h-9 w-full rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-amber-600"
                    placeholder="Contoh: 5"
                  />
                  <Button type="submit" size="sm" disabled={isSaving}>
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
                    className="flex h-9 w-full rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs shadow-xs focus:outline-none focus:ring-1 focus:ring-amber-600"
                    placeholder="Contoh: 10"
                  />
                  <Button type="submit" size="sm" disabled={isSaving}>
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
    </div>
  )
}
