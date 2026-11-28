import { useMemo, useState } from 'react'
import { ArrowUpRight, Banknote, CalendarDays, Store, UtensilsCrossed } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { DataTable } from '@/components/data-table/DataTable'
import { ExcelToolbar } from '@/components/excel/ExcelToolbar'
import { createRevenueColumns } from '@/components/finance/revenueColumns'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { useAuth } from '@/lib/auth/useAuth'
import { buildRevenueExportSheets } from '@/lib/excel/exporters'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { financeListEmpty } from '@/lib/finance/gaps'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useMonthlyRevenuesQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'
import type { PageId } from '@/types/navigation'

interface RevenuePageProps {
  onNavigate?: (page: PageId) => void
}

export function RevenuePage({ onNavigate }: RevenuePageProps) {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'ADMIN'
  const revenuesQuery = useMonthlyRevenuesQuery()
  const [selectedMonth, setSelectedMonth] = useState('')

  const rows = useMemo(() => revenuesQuery.data ?? [], [revenuesQuery.data])
  const filteredRows = useMemo(
    () => (selectedMonth ? rows.filter((row) => row.periodMonth === selectedMonth) : rows),
    [rows, selectedMonth],
  )
  const isLoading = revenuesQuery.isPending
  const error = revenuesQuery.error ? errorMessage(revenuesQuery.error) : null

  const summary = useMemo(() => {
    let totalNett = 0
    let totalMoka = 0
    let totalOnlineDelivery = 0
    for (const row of filteredRows) {
      totalNett += row.nettIncome
      totalMoka += row.omzetMoka
      totalOnlineDelivery += row.gofood + row.shopeeFood
    }
    const latest = filteredRows[0] ?? null
    return { totalNett, totalMoka, totalOnlineDelivery, latest }
  }, [filteredRows])

  const columns = useMemo(() => createRevenueColumns(), [])

  const emptyTitle = selectedMonth
    ? `Belum ada pendapatan untuk ${formatMonthIndonesian(selectedMonth)}`
    : financeListEmpty.revenues.title
  const emptyDescription = selectedMonth
    ? `Bulan ${formatMonthIndonesian(selectedMonth)} belum memiliki input harian di Rekapan Keuangan. Input data harian melalui menu Rekapan Keuangan agar pendapatan bulanan terhitung otomatis.`
    : financeListEmpty.revenues.detail

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      {error && (
        <ErrorState
          title="Pendapatan bulanan gagal dimuat"
          message={error}
          onRetry={() => void revenuesQuery.refetch()}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Nett Income"
          value={<Money value={summary.totalNett} />}
          hint={
            summary.latest
              ? `Terbaru: ${formatMonthIndonesian(summary.latest.periodMonth)}`
              : 'Belum ada data tercatat'
          }
          icon={Banknote}
          tone="good"
        />
        <KpiCard
          label="Total Omzet Moka"
          value={<Money value={summary.totalMoka} />}
          hint="Akumulasi kasir Moka"
          icon={Store}
          tone="neutral"
        />
        <KpiCard
          label="GoFood & Shopee Food"
          value={<Money value={summary.totalOnlineDelivery} />}
          hint="Akumulasi kanal delivery"
          icon={UtensilsCrossed}
          tone="neutral"
        />
        <KpiCard
          label="Bulan Tercatat"
          value={filteredRows.length}
          hint="Otomatis dari Rekapan Keuangan"
          icon={CalendarDays}
          tone="neutral"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-1">
            <CardTitle>Daftar Pendapatan Bulanan (Otomatis)</CardTitle>
            <CardDescription>
              Read-only — angka bulanan otomatis diturunkan dari input harian di Rekapan Keuangan
              (Nett Income = Omzet Moka - Tax + GoFood + Shopee Food).
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Input
              type="month"
              aria-label="Filter bulan pendapatan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 w-44 text-sm"
            />
            {selectedMonth && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedMonth('')}
              >
                Semua Bulan
              </Button>
            )}
            {isAdmin && (
              <ExcelToolbar
                onExport={() =>
                  downloadWorkbook(
                    `pendapatan-bulanan-${selectedMonth || currentJakartaYearMonth()}`,
                    buildRevenueExportSheets(filteredRows),
                  )
                }
                exportDisabled={isLoading || filteredRows.length === 0}
                canImport={false}
              />
            )}
            {onNavigate && (
              <Button
                type="button"
                variant="outline"
                onClick={() => onNavigate('financialRecap')}
              >
                Buka Rekapan Keuangan
                <ArrowUpRight />
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <DataTable
              columns={columns}
              data={filteredRows}
              searchPlaceholder="Cari bulan (mis. November 2026)…"
              initialSorting={[{ id: 'periodMonth', desc: true }]}
              emptyTitle={emptyTitle}
              emptyDescription={emptyDescription}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
