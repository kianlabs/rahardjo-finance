import { useMemo, useState } from 'react'
import { Banknote, CalendarDays, Plus, Store, UtensilsCrossed } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { DataTable } from '@/components/data-table/DataTable'
import { createRevenueColumns } from '@/components/finance/revenueColumns'
import { RevenueDeleteDialog } from '@/components/finance/RevenueDeleteDialog'
import { RevenueFormDialog } from '@/components/finance/RevenueFormDialog'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { financeListEmpty } from '@/lib/finance/gaps'
import type { MonthlyRevenueRow } from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useMonthlyRevenuesQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

export function RevenuePage() {
  const revenuesQuery = useMonthlyRevenuesQuery()
  const invalidateFinance = useInvalidateFinance()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<MonthlyRevenueRow | null>(null)
  const [deleting, setDeleting] = useState<MonthlyRevenueRow | null>(null)

  const rows = useMemo(() => revenuesQuery.data ?? [], [revenuesQuery.data])
  const isLoading = revenuesQuery.isPending
  const error = revenuesQuery.error ? errorMessage(revenuesQuery.error) : null

  const summary = useMemo(() => {
    let totalNett = 0
    let totalMoka = 0
    let totalOnlineDelivery = 0
    for (const row of rows) {
      totalNett += row.nettIncome
      totalMoka += row.omzetMoka
      totalOnlineDelivery += row.gofood + row.shopeeFood
    }
    const latest = rows[0] ?? null
    return { totalNett, totalMoka, totalOnlineDelivery, latest }
  }, [rows])

  const columns = useMemo(
    () =>
      createRevenueColumns({
        onEdit: (row) => {
          setEditing(row)
          setFormOpen(true)
        },
        onDelete: (row) => setDeleting(row),
      }),
    [],
  )

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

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
          value={rows.length}
          hint="Satu rekap per bulan (YYYY-MM)"
          icon={CalendarDays}
          tone="neutral"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-1">
            <CardTitle>Daftar Pendapatan Bulanan</CardTitle>
            <CardDescription>
              Nett Income dihitung otomatis dari Omzet Moka + Tax + GoFood + Shopee Food.
            </CardDescription>
          </div>
          <Button type="button" onClick={openCreate} className="self-start sm:self-auto">
            <Plus />
            Tambah Pendapatan
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <DataTable
              columns={columns}
              data={rows}
              searchPlaceholder="Cari bulan (mis. Oktober 2025)…"
              initialSorting={[{ id: 'periodMonth', desc: true }]}
              emptyTitle={financeListEmpty.revenues.title}
              emptyDescription={financeListEmpty.revenues.detail}
            />
          )}
        </CardContent>
      </Card>

      <RevenueFormDialog
        key={formOpen ? (editing?.id ?? 'new') : 'closed'}
        open={formOpen}
        onOpenChange={(nextOpen) => {
          setFormOpen(nextOpen)
          if (!nextOpen) setEditing(null)
        }}
        editing={editing}
        existingRows={rows}
        onSaved={invalidateFinance}
      />

      <RevenueDeleteDialog
        target={deleting}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleting(null)
        }}
        onDeleted={invalidateFinance}
      />
    </div>
  )
}
