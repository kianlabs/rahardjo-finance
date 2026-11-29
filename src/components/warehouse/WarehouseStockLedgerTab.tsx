import { useMemo, useState } from 'react'
import { AlertTriangle, Boxes, CheckCircle2, Info, Loader2, Plus, RefreshCw, Wallet } from 'lucide-react'
import { toast } from 'sonner'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { DataTable } from '@/components/data-table/DataTable'
import { ExcelImportDialog } from '@/components/excel/ExcelImportDialog'
import { ExcelToolbar } from '@/components/excel/ExcelToolbar'
import { fieldInputClass } from '@/components/finance/formParts'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAuth } from '@/lib/auth/useAuth'
import { buildWarehouseStockExportSheets } from '@/lib/excel/exporters'
import { commitWarehouseStockImport, parseWarehouseStockImport } from '@/lib/excel/importers'
import { buildWarehouseStockTemplateSheets } from '@/lib/excel/templates'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { financeListEmpty } from '@/lib/finance/gaps'
import { formatQuantity } from '@/lib/finance/money'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import {
  summarizeWarehouseStocks,
  syncWarehouseStockOutFromDailySold,
  type DailySoldOutEntry,
  type WarehouseStockRow,
  type WarehouseStockStatus,
} from '@/lib/warehouse/warehouseStock'
import { useMonthlyPurchaseItemsQuery, useWarehouseStocksQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'
import { createWarehouseStockColumns } from './warehouseStockColumns'
import { WarehouseStockDeleteDialog } from './WarehouseStockDeleteDialog'
import { WarehouseStockFormDialog } from './WarehouseStockFormDialog'

type StatusFilter = 'all' | WarehouseStockStatus

export function WarehouseStockLedgerTab() {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'ADMIN'
  const [yearMonth, setYearMonth] = useState(currentJakartaYearMonth)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<WarehouseStockRow | null>(null)
  const [preselectedItemId, setPreselectedItemId] = useState<string | undefined>(undefined)
  const [deleting, setDeleting] = useState<WarehouseStockRow | null>(null)
  const [isSyncingSold, setIsSyncingSold] = useState(false)

  const stocksQuery = useWarehouseStocksQuery(yearMonth)
  const itemsQuery = useMonthlyPurchaseItemsQuery()
  const invalidateFinance = useInvalidateFinance()

  const rows = useMemo(() => stocksQuery.data?.rows ?? [], [stocksQuery.data?.rows])
  const existingItemIds = useMemo(() => new Set(rows.map((r) => r.itemId)), [rows])
  const incomingByItem = useMemo(
    () => stocksQuery.data?.incomingByItem ?? {},
    [stocksQuery.data?.incomingByItem],
  )
  const dailySoldByItem = useMemo(
    () => stocksQuery.data?.dailySoldByItem ?? {},
    [stocksQuery.data?.dailySoldByItem],
  )
  const dailySoldEntries = useMemo<DailySoldOutEntry[]>(
    () =>
      Object.entries(dailySoldByItem)
        .filter(([, soldQty]) => Number.isFinite(soldQty) && soldQty >= 0)
        .map(([itemId, soldQty]) => ({ itemId, soldQty })),
    [dailySoldByItem],
  )
  const directToBarPurchases = useMemo(
    () => stocksQuery.data?.directToBarPurchases ?? [],
    [stocksQuery.data?.directToBarPurchases],
  )
  const untrackedIncomingPurchases = useMemo(
    () => stocksQuery.data?.untrackedIncomingPurchases ?? [],
    [stocksQuery.data?.untrackedIncomingPurchases],
  )
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])

  const isLoading = stocksQuery.isPending || itemsQuery.isPending
  const failure = stocksQuery.error ?? itemsQuery.error
  const error = failure ? errorMessage(failure) : null
  const monthLabel = formatMonthIndonesian(yearMonth)

  const filteredRows = useMemo(
    () => (statusFilter === 'all' ? rows : rows.filter((row) => row.status === statusFilter)),
    [rows, statusFilter],
  )

  const allTotals = useMemo(() => summarizeWarehouseStocks(rows), [rows])
  const visibleTotals = useMemo(() => summarizeWarehouseStocks(filteredRows), [filteredRows])

  const columns = useMemo(
    () =>
      createWarehouseStockColumns({
        onEdit: (row) => {
          setEditing(row)
          setPreselectedItemId(undefined)
          setFormOpen(true)
        },
        onDelete: (row) => setDeleting(row),
      }),
    [],
  )

  function openCreate(itemId?: string) {
    setEditing(null)
    setPreselectedItemId(itemId)
    setFormOpen(true)
  }

  function retry() {
    void stocksQuery.refetch()
    void itemsQuery.refetch()
  }

  async function handleSyncDailySold() {
    if (dailySoldEntries.length === 0) return
    setIsSyncingSold(true)
    const result = await syncWarehouseStockOutFromDailySold(yearMonth, dailySoldEntries)
    setIsSyncingSold(false)
    if (!result.success) {
      toast.error(result.error || 'Gagal menyinkronkan Barang Keluar dari Daily Report.')
      return
    }
    toast.success(`Barang Keluar disinkronkan dari Daily Report (${result.updatedCount} item diperbarui).`)
    invalidateFinance()
  }

  const counts: Record<StatusFilter, number> = {
    all: allTotals.totalItems,
    aman: allTotals.safeCount,
    restock: allTotals.restockCount,
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <Label htmlFor="warehouse-stock-month">Bulan stok gudang</Label>
        <Input
          id="warehouse-stock-month"
          type="month"
          value={yearMonth}
          onChange={(e) => e.target.value && setYearMonth(e.target.value)}
          className={`sm:w-48 ${fieldInputClass}`}
        />
      </div>

      {error && (
        <ErrorState
          title="Data stok gudang gagal dimuat"
          message={error}
          onRetry={retry}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Nilai Stok"
          value={<Money value={visibleTotals.totalStockValue} />}
          hint={`Jumlah seluruh baris tampil · ${monthLabel}`}
          icon={Wallet}
          tone="neutral"
        />
        <KpiCard
          label="Total Item Gudang"
          value={allTotals.totalItems.toLocaleString('id-ID')}
          hint={`Periode ${monthLabel}`}
          icon={Boxes}
          tone="neutral"
        />
        <KpiCard
          label="Stok Aman"
          value={allTotals.safeCount.toLocaleString('id-ID')}
          hint="Stok Akhir > 2"
          icon={CheckCircle2}
          tone="good"
        />
        <KpiCard
          label="Perlu Restock"
          value={allTotals.restockCount.toLocaleString('id-ID')}
          hint={
            allTotals.negativeCount > 0
              ? `Stok Akhir ≤ 2 · ${allTotals.negativeCount} stok negatif`
              : 'Stok Akhir ≤ 2'
          }
          icon={AlertTriangle}
          tone={allTotals.restockCount > 0 ? 'warn' : 'neutral'}
        />
      </div>

      {directToBarPurchases.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <Info className="size-4 shrink-0 text-foreground" />
          <span>
            Pengecualian langsung ke Bar (tidak masuk Gudang):{' '}
            {directToBarPurchases
              .map(
                (item) =>
                  `${item.itemName} (${formatQuantity(item.totalActualQty)} ${item.unitSymbol})`,
              )
              .join(', ')}
            .
          </span>
          <Badge variant="outline">Langsung ke Bar</Badge>
        </div>
      )}

      {untrackedIncomingPurchases.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-3 text-sm">
          <span className="text-muted-foreground">
            Ada <strong className="text-foreground">{untrackedIncomingPurchases.length}</strong> item dengan Realisasi Belanja Bulanan {monthLabel} yang belum dicatat di Stok Gudang:{' '}
            {untrackedIncomingPurchases
              .slice(0, 3)
              .map((item) => `${item.itemName} (+${formatQuantity(item.totalActualQty)} ${item.unitSymbol})`)
              .join(', ')}
            {untrackedIncomingPurchases.length > 3 ? ', …' : ''}.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openCreate(untrackedIncomingPurchases[0]?.itemId)}
          >
            <Plus />
            Catat ke Gudang
          </Button>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-1">
            <CardTitle>Daftar Stok Gudang — {monthLabel}</CardTitle>
            <CardDescription>
              Stok Akhir = Stok Awal + Barang Masuk − Barang Keluar. Barang Masuk berasal dari Realisasi Belanja Bulanan (kecuali Buah &amp; Es Batu), dan Barang Keluar ditarik otomatis dari total Terjual (Sold) Daily Report. Status Perlu Restock jika Stok Akhir ≤ 2.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isAdmin && (
              <ExcelToolbar
                onExport={() =>
                  downloadWorkbook(
                    `stok-gudang-${yearMonth}`,
                    buildWarehouseStockExportSheets(filteredRows, yearMonth),
                  )
                }
                exportDisabled={isLoading || filteredRows.length === 0}
                canImport={isAdmin}
                onDownloadTemplate={() =>
                  downloadWorkbook(
                    `template-stok-gudang-${yearMonth}`,
                    buildWarehouseStockTemplateSheets(yearMonth, items),
                  )
                }
                onOpenImport={() => setImportOpen(true)}
              />
            )}
            {dailySoldEntries.length > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={isSyncingSold}
                onClick={() => void handleSyncDailySold()}
              >
                {isSyncingSold ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                Sinkronkan Barang Keluar
              </Button>
            )}
            <Button type="button" onClick={() => openCreate()}>
              <Plus />
              Tambah Stok Gudang
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup
              type="single"
              variant="outline"
              value={statusFilter}
              onValueChange={(value) => value && setStatusFilter(value as StatusFilter)}
              aria-label="Filter status stok gudang"
              className="flex-wrap"
            >
              {(
                [
                  ['all', 'Semua'],
                  ['aman', 'Aman'],
                  ['restock', 'Perlu Restock'],
                ] as const
              ).map(([key, label]) => (
                <ToggleGroupItem key={key} value={key} className="h-11 px-3 md:h-9">
                  {label}{' '}
                  <span className="ml-1 text-xs text-muted-foreground num">{counts[key]}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <DataTable
              columns={columns}
              data={filteredRows}
              pageSize={25}
              searchPlaceholder="Cari kode, nama barang, kategori, atau pemasok…"
              emptyTitle={financeListEmpty.warehouseStocks.title}
              emptyDescription={financeListEmpty.warehouseStocks.detail}
            />
          )}
        </CardContent>
      </Card>

      <WarehouseStockFormDialog
        key={formOpen ? (editing?.id ?? `new-${yearMonth}-${preselectedItemId ?? ''}`) : 'closed'}
        open={formOpen}
        onOpenChange={(nextOpen) => {
          setFormOpen(nextOpen)
          if (!nextOpen) {
            setEditing(null)
            setPreselectedItemId(undefined)
          }
        }}
        defaultPeriodMonth={yearMonth}
        editing={editing}
        preselectedItemId={preselectedItemId}
        items={items}
        incomingByItem={incomingByItem}
        onSaved={(savedPeriodMonth) => {
          if (savedPeriodMonth !== yearMonth) {
            setYearMonth(savedPeriodMonth)
          }
          invalidateFinance()
        }}
      />

      <WarehouseStockDeleteDialog
        target={deleting}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleting(null)
        }}
        onDeleted={invalidateFinance}
      />

      {isAdmin && (
        <ExcelImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          title={`Impor Data Stok Gudang — ${monthLabel}`}
          description={`Unggah file Excel sesuai template Data Stok Gudang untuk periode ${monthLabel} (${yearMonth}). Barang Masuk, Stok Akhir, dan Nilai Stok dihitung otomatis.`}
          previewColumns={[
            'Barang',
            'Stok Awal',
            'Barang Keluar',
            'Harga per Unit',
            'Tanggal Kadaluarsa',
            'Pemasok',
          ]}
          parseWorkbook={(wb) =>
            parseWarehouseStockImport(wb, items, existingItemIds, yearMonth)
          }
          onCommit={commitWarehouseStockImport}
          onCompleted={invalidateFinance}
          onDownloadTemplate={() =>
            downloadWorkbook(
              `template-stok-gudang-${yearMonth}`,
              buildWarehouseStockTemplateSheets(yearMonth, items),
            )
          }
        />
      )}
    </div>
  )
}
