import type { ReactNode } from 'react'

import { Card } from '../../components/common/Card'
import { formatMonthIndonesian } from '../monthly/dateUtils'
import type { PnlView } from './calc'
import { financeListEmpty, type FinanceListEmptyKey } from './gaps'
import { formatPercentFromRate, formatQuantity, formatRupiah } from './money'
import { useMonthClose } from './useMonthClose'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-semibold text-coffee-800">
      {label}
      <div className="mt-1 font-normal">{children}</div>
    </label>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-status-red">{message}</div>
  )
}

export function EmptyList({ list }: { list: FinanceListEmptyKey }) {
  const state = financeListEmpty[list]
  return (
    <div className="py-6 text-center border-2 border-dashed border-neutral-200 rounded-lg">
      <h3 className="text-sm font-semibold text-coffee-950">{state.title}</h3>
      <p className="text-xs text-coffee-600 max-w-md mx-auto mt-1">{state.detail}</p>
    </div>
  )
}

function Amount({ value }: { value: number | null }) {
  if (value === null) return <span className="text-coffee-600">Belum dihitung</span>
  return <span className={value < 0 ? 'text-status-red font-semibold' : 'text-coffee-950'}>{formatRupiah(value)}</span>
}

export function FinanceSummary({
  pnl,
  monthLabel,
  scope = 'full',
}: {
  pnl: PnlView
  monthLabel: string
  scope?: 'full' | 'comparison'
}) {
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="rounded-lg border border-neutral-200 bg-white p-3">
          <dt className="font-semibold text-coffee-700">Omzet shift tercatat</dt>
          <dd className="mt-1 text-sm">{formatRupiah(pnl.recordedRevenue)}</dd>
          <p className="mt-1 text-coffee-600">Jumlah omzet yang tercatat pada shift {monthLabel}. Bukan definisi omzet kotor atau bersih.</p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white p-3">
          <dt className="font-semibold text-coffee-700">Perbandingan 40% omzet</dt>
          <dd className="mt-1 text-sm">{formatRupiah(pnl.comparison40)}</dd>
          <p className="mt-1 text-coffee-600">40% dari omzet shift tercatat bulan yang sama. Ini pembanding, bukan HPP aktual.</p>
        </div>
        <div className="rounded-lg border border-neutral-200 bg-white p-3">
          <dt className="font-semibold text-coffee-700">HPP aktual</dt>
          <dd className="mt-1 text-sm">
            <Amount value={pnl.actualHpp} />
          </dd>
          {pnl.hppStatus === 'empty' && (
            <p className="mt-1 text-coffee-600">
              Belum ada konsumsi posted untuk penjualan, kalibrasi, waste, atau kedaluwarsa pada bulan ini.
            </p>
          )}
          {pnl.hppStatus === 'missing_cost' && (
            <p className="mt-1 text-coffee-600">
              Ada konsumsi tanpa biaya perolehan dari penerimaan barang berstatus POSTED. Harga default item tidak dipakai.
            </p>
          )}
        </div>
        {scope === 'full' && (
          <div className="rounded-lg border border-neutral-200 bg-white p-3">
            <dt className="font-semibold text-coffee-700">Pengeluaran lain</dt>
            <dd className="mt-1 text-sm">{formatRupiah(pnl.otherExpenses)}</dd>
            <p className="mt-1 text-coffee-600">Jumlah pengeluaran pada bulan ini. Angka ini tidak dipotong dari laba di bawah.</p>
          </div>
        )}
      </dl>

      {scope === 'comparison' ? null : pnl.grossProfit === null ? (
        <p className="text-xs text-coffee-700">
          Laba kotor, insentif, dan pajak tidak ditampilkan karena HPP aktual belum lengkap. Laba bersih juga tidak ditampilkan.
        </p>
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-neutral-200 p-3">
            <dt className="font-semibold text-coffee-700">Laba kotor</dt>
            <dd className="mt-1 text-sm">{formatRupiah(pnl.grossProfit)}</dd>
            <p className="mt-1 text-coffee-600">Omzet shift tercatat dikurangi HPP aktual.</p>
          </div>
          <div className="rounded-lg border border-neutral-200 p-3">
            <dt className="font-semibold text-coffee-700">Insentif</dt>
            <dd className="mt-1 text-sm">
              {pnl.incentive === null || pnl.incentiveRate === null
                ? 'Tarif insentif belum ada'
                : `${formatRupiah(pnl.incentive)} (${formatPercentFromRate(pnl.incentiveRate)} dari laba kotor)`}
            </dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-3">
            <dt className="font-semibold text-coffee-700">Pajak</dt>
            <dd className="mt-1 text-sm">
              {pnl.tax === null || pnl.taxRate === null
                ? 'Tarif pajak belum ada'
                : `${formatRupiah(pnl.tax)} (${formatPercentFromRate(pnl.taxRate)} dari laba kotor)`}
            </dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-3">
            <dt className="font-semibold text-coffee-700">Laba kotor setelah insentif dan pajak</dt>
            <dd className="mt-1 text-sm">
              <Amount value={pnl.profitAfterIncentiveAndTax} />
            </dd>
            <p className="mt-1 text-coffee-600">
              Pengeluaran lain tidak dipotong di sini. Laba bersih tidak dihitung pada slice ini.
            </p>
          </div>
        </dl>
      )}

      {pnl.items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-neutral-200 bg-white/60 text-left text-[11px] font-semibold uppercase tracking-wider text-coffee-700">
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2 text-right">Konsumsi</th>
                <th className="px-3 py-2 text-right">Biaya rata-rata</th>
                <th className="px-3 py-2 text-right">HPP aktual</th>
              </tr>
            </thead>
            <tbody>
              {pnl.items.map((item) => (
                <tr key={item.itemId} className="border-b border-neutral-200 text-coffee-900">
                  <td className="px-3 py-2">{item.itemName}</td>
                  <td className="px-3 py-2 text-right">{formatQuantity(item.consumedBaseQty)}</td>
                  <td className="px-3 py-2 text-right">
                    {item.weightedAverageCost === null ? 'Belum ada biaya perolehan' : formatRupiah(item.weightedAverageCost)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {item.actualHpp === null ? 'Belum dihitung' : formatRupiah(item.actualHpp)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function HppComparisonBlock({ yearMonth }: { yearMonth: string }) {
  const { data, error, isLoading } = useMonthClose(yearMonth)
  const monthLabel = formatMonthIndonesian(yearMonth)

  return (
    <Card title="Perbandingan HPP" subtitle={monthLabel}>
      {isLoading && <p className="text-xs text-coffee-600">Memuat perbandingan HPP...</p>}
      {error && <FormError message={error} />}
      {data && <FinanceSummary pnl={data.pnl} monthLabel={monthLabel} scope="comparison" />}
    </Card>
  )
}
