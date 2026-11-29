import { lazy, Suspense, useMemo, useState } from 'react'
import { ListChecks, Plus, Receipt, Scale, Wallet } from 'lucide-react'
import { useSearchParams } from 'react-router'

import { loadPurchasePage } from '@/app/pageChunks'
import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { FeatureGuide } from '@/components/common/FeatureGuide'
import { DataTable } from '@/components/data-table/DataTable'
import { ExcelImportDialog } from '@/components/excel/ExcelImportDialog'
import { ExcelToolbar } from '@/components/excel/ExcelToolbar'
import { fieldInputClass } from '@/components/finance/formParts'
import { createMonthlyPurchaseColumns } from '@/components/finance/monthlyPurchaseColumns'
import { MonthlyPurchaseDeleteDialog } from '@/components/finance/MonthlyPurchaseDeleteDialog'
import { MonthlyPurchaseFormDialog } from '@/components/finance/MonthlyPurchaseFormDialog'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/lib/auth/useAuth'
import { buildMonthlyPurchaseExportSheets } from '@/lib/excel/exporters'
import { commitMonthlyPurchaseImport, parseMonthlyPurchaseImport } from '@/lib/excel/importers'
import { buildMonthlyPurchaseTemplateSheets } from '@/lib/excel/templates'
import { downloadWorkbook } from '@/lib/excel/workbook'
import { financeListEmpty } from '@/lib/finance/gaps'
import { formatQuantity } from '@/lib/finance/money'
import {
  summarizeMonthlyPurchases,
  type MonthlyPurchaseRow,
} from '@/lib/finance/monthlyPurchase'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useMonthlyPurchaseItemsQuery, useMonthlyPurchasesQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

const PurchasePage = lazy(() => loadPurchasePage().then((m) => ({ default: m.PurchasePage })))

type ProcurementTab = 'monthly' | 'po'

export function MonthlyPurchasePage() {
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'ADMIN'
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab: ProcurementTab = searchParams.get('tab') === 'po' ? 'po' : 'monthly'

  function handleTabChange(next: string) {
    const target: ProcurementTab = next === 'po' ? 'po' : 'monthly'
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev)
        if (target === 'monthly') params.delete('tab')
        else params.set('tab', target)
        return params
      },
      { replace: true },
    )
  }

  const [yearMonth, setYearMonth] = useState(currentJakartaYearMonth)
  const purchasesQuery = useMonthlyPurchasesQuery(yearMonth)
  const itemsQuery = useMonthlyPurchaseItemsQuery()
  const invalidateFinance = useInvalidateFinance()

  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<MonthlyPurchaseRow | null>(null)
  const [deleting, setDeleting] = useState<MonthlyPurchaseRow | null>(null)

  const rows = useMemo(() => purchasesQuery.data ?? [], [purchasesQuery.data])
  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data])
  const isLoading = purchasesQuery.isPending || itemsQuery.isPending
  const failure = purchasesQuery.error ?? itemsQuery.error
  const error = failure ? errorMessage(failure) : null
  const monthLabel = formatMonthIndonesian(yearMonth)

  const totals = useMemo(() => summarizeMonthlyPurchases(rows), [rows])

  const columns = useMemo(
    () =>
      createMonthlyPurchaseColumns({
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

  function retry() {
    void purchasesQuery.refetch()
    void itemsQuery.refetch()
  }

  const varianceTone =
    totals.variance > 0 ? 'bad' : totals.variance < 0 ? 'good' : 'neutral'
  const varianceHint =
    totals.variance > 0
      ? 'Cost lebih besar dari Budget'
      : totals.variance < 0
        ? 'Cost lebih hemat dari Budget'
        : 'Cost sesuai Budget'

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="h-10 w-full justify-start sm:w-fit md:h-9">
          <TabsTrigger value="monthly" className="px-3">
            Belanja Bulanan (HPP &amp; Stok)
          </TabsTrigger>
          <TabsTrigger value="po" className="px-3">
            PO &amp; Pelunasan Vendor
          </TabsTrigger>
        </TabsList>
        {activeTab === 'monthly' && (
          <div className="flex shrink-0 items-center gap-2">
            <Label htmlFor="monthly-purchase-month">Bulan belanja</Label>
            <Input
              id="monthly-purchase-month"
              type="month"
              value={yearMonth}
              onChange={(e) => e.target.value && setYearMonth(e.target.value)}
              className={`sm:w-48 ${fieldInputClass}`}
            />
          </div>
        )}
      </div>

      <TabsContent value="monthly" className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
        <FeatureGuide
          title="Cara pakai Belanja Bulanan"
          summary="Mencatat budget & realisasi belanja bahan baku yang otomatis mengisi Stok Gudang & HPP."
          steps={[
            'Pilih bulan belanja di kanan atas, lalu klik "Tambah Belanja" (atau "Impor Excel" untuk upload banyak transaksi sekaligus).',
            'Pilih Item dari Master Data, isi Rencana Pembelian & Harga Satuan (Budget otomatis terhitung), lalu isi Realisasi Pembelian & Cost aktual.',
            'Gunakan tombol "Simpan & Tambah Lagi" saat mencatat banyak barang dari satu struk belanja.',
            'Realisasi Pembelian otomatis mengalir ke kolom Barang Masuk di menu Gudang (kecuali Buah & Es Batu yang langsung ke Bar).',
          ]}
          tip="Tab PO & Pelunasan Vendor di sebelahnya khusus untuk melacak hutang/pembayaran bertahap ke supplier dan tidak menambah stok gudang."
        />

      {error && (
        <ErrorState
          title="Belanja bulanan gagal dimuat"
          message={error}
          onRetry={retry}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Budget"
          value={<Money value={totals.totalBudget} />}
          hint={`Periode ${monthLabel}`}
          icon={Wallet}
          tone="neutral"
        />
        <KpiCard
          label="Total Cost"
          value={<Money value={totals.totalCost} />}
          hint="Total pengeluaran aktual bulan ini"
          icon={Receipt}
          tone="neutral"
        />
        <KpiCard
          label="Selisih (Cost − Budget)"
          value={
            <span className="num">
              {totals.variance > 0 ? '+' : totals.variance < 0 ? '−' : ''}
              <Money value={Math.abs(totals.variance)} />
            </span>
          }
          hint={varianceHint}
          icon={Scale}
          tone={varianceTone}
        />
        <KpiCard
          label="Jumlah Record"
          value={totals.itemCount}
          hint={`Total realisasi: ${formatQuantity(totals.totalActualQty)} unit`}
          icon={ListChecks}
          tone="neutral"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-1">
            <CardTitle>Daftar Belanja Bulanan — {monthLabel}</CardTitle>
            <CardDescription>
              Harga Total dan Budget dihitung otomatis dari Harga Satuan × Rencana Pembelian. Total Budget dan Total Cost menjumlahkan semua record bulan ini.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {isAdmin && (
              <ExcelToolbar
                onExport={() =>
                  downloadWorkbook(
                    `belanja-bulanan-${yearMonth}`,
                    buildMonthlyPurchaseExportSheets(rows, yearMonth),
                  )
                }
                exportDisabled={isLoading || rows.length === 0}
                canImport={isAdmin}
                onDownloadTemplate={() =>
                  downloadWorkbook(
                    `template-belanja-bulanan-${yearMonth}`,
                    buildMonthlyPurchaseTemplateSheets(yearMonth, items),
                  )
                }
                onOpenImport={() => setImportOpen(true)}
              />
            )}
            <Button type="button" onClick={openCreate}>
              <Plus />
              Tambah Belanja
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <DataTable
              columns={columns}
              data={rows}
              pageSize={25}
              searchPlaceholder="Cari item, vendor, atau paid by…"
              emptyTitle={financeListEmpty.monthlyPurchases.title}
              emptyDescription={financeListEmpty.monthlyPurchases.detail}
            />
          )}
        </CardContent>
      </Card>

      <MonthlyPurchaseFormDialog
        key={formOpen ? (editing?.id ?? `new-${yearMonth}`) : 'closed'}
        open={formOpen}
        onOpenChange={(nextOpen) => {
          setFormOpen(nextOpen)
          if (!nextOpen) setEditing(null)
        }}
        defaultPeriodMonth={yearMonth}
        editing={editing}
        items={items}
        onSaved={(savedPeriodMonth) => {
          if (savedPeriodMonth !== yearMonth) {
            setYearMonth(savedPeriodMonth)
          }
          invalidateFinance()
        }}
      />

      <MonthlyPurchaseDeleteDialog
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
          title={`Impor Belanja Bulanan — ${monthLabel}`}
          description={`Unggah file Excel sesuai template Belanja Bulanan untuk periode ${monthLabel} (${yearMonth}). Harga Total & Budget dihitung otomatis.`}
          previewColumns={[
            'Item',
            'Rencana Pembelian',
            'Harga Satuan',
            'Cost',
            'Realisasi Pembelian',
            'Tanggal Transaksi',
            'Vendor',
          ]}
          parseWorkbook={(wb) => parseMonthlyPurchaseImport(wb, items, yearMonth)}
          onCommit={commitMonthlyPurchaseImport}
          onCompleted={invalidateFinance}
          onDownloadTemplate={() =>
            downloadWorkbook(
              `template-belanja-bulanan-${yearMonth}`,
              buildMonthlyPurchaseTemplateSheets(yearMonth, items),
            )
          }
        />
      )}
      </TabsContent>

      <TabsContent value="po" className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
        <Suspense fallback={<Skeleton className="h-96 rounded-xl" aria-label="Memuat daftar pembelian vendor" />}>
          <PurchasePage />
        </Suspense>
      </TabsContent>
    </Tabs>
  )
}
