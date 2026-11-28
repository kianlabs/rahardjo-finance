import { useMemo, useState } from 'react'
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Percent,
  Plus,
  Receipt,
  Store,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { DataTable } from '@/components/data-table/DataTable'
import { createFinancialRecapColumns } from '@/components/finance/financialRecapColumns'
import { FinancialRecapDeleteDialog } from '@/components/finance/FinancialRecapDeleteDialog'
import { FinancialRecapFormDialog } from '@/components/finance/FinancialRecapFormDialog'
import { Rupiah } from '@/components/finance/formParts'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { ErrorState, Skeleton } from '@/components/ui/states'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  aggregateMonthlyFinancialRecaps,
  calculateOverallFinancialRecapTotal,
  currentJakartaDate,
  formatProfitPercent,
  type DailyFinancialRecapRow,
} from '@/lib/finance/financialRecap'
import { financeListEmpty } from '@/lib/finance/gaps'
import { currentJakartaYearMonth } from '@/lib/finance/revenue'
import { formatMonthIndonesian, getPreviousYearMonth } from '@/lib/monthly/dateUtils'
import { cn } from '@/lib/utils'
import { useDailyFinancialRecapsQuery } from '@/queries/finance'
import { errorMessage } from '@/queries/unwrap'

type RecapTab = 'daily' | 'revenue' | 'expense'

function shiftYearMonth(yearMonth: string, delta: -1 | 1): string {
  const [yStr, mStr] = yearMonth.split('-')
  const year = Number.parseInt(yStr, 10)
  const month = Number.parseInt(mStr, 10)
  if (Number.isNaN(year) || Number.isNaN(month)) return currentJakartaYearMonth()
  if (delta === -1 && month === 1) return `${year - 1}-12`
  if (delta === 1 && month === 12) return `${year + 1}-01`
  return `${year}-${String(month + delta).padStart(2, '0')}`
}

export function FinancialRecapPage() {
  const recapsQuery = useDailyFinancialRecapsQuery()
  const invalidateFinance = useInvalidateFinance()

  const [activeTab, setActiveTab] = useState<RecapTab>('daily')
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<DailyFinancialRecapRow | null>(null)
  const [deleting, setDeleting] = useState<DailyFinancialRecapRow | null>(null)

  const currentMonth = currentJakartaYearMonth()
  const previousMonth = getPreviousYearMonth(currentMonth)

  const dailyRows = useMemo(() => recapsQuery.data ?? [], [recapsQuery.data])
  const monthlySummaries = useMemo(
    () => aggregateMonthlyFinancialRecaps(dailyRows),
    [dailyRows],
  )
  const overall = useMemo(
    () => calculateOverallFinancialRecapTotal(monthlySummaries),
    [monthlySummaries],
  )

  const filteredMonthlySummaries = useMemo(
    () =>
      selectedMonth
        ? monthlySummaries.filter((row) => row.periodMonth === selectedMonth)
        : monthlySummaries,
    [monthlySummaries, selectedMonth],
  )
  const filteredOverall = useMemo(
    () => calculateOverallFinancialRecapTotal(filteredMonthlySummaries),
    [filteredMonthlySummaries],
  )

  const filteredDailyRows = useMemo(
    () =>
      selectedMonth
        ? dailyRows.filter((row) => row.periodMonth === selectedMonth)
        : dailyRows,
    [dailyRows, selectedMonth],
  )

  const isLoading = recapsQuery.isPending
  const error = recapsQuery.error ? errorMessage(recapsQuery.error) : null

  const columns = useMemo(
    () =>
      createFinancialRecapColumns({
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

  function stepMonth(delta: -1 | 1) {
    setSelectedMonth((prev) => {
      if (!prev) return delta === -1 ? previousMonth : currentMonth
      return shiftYearMonth(prev, delta)
    })
  }

  const defaultFormDate = selectedMonth
    ? `${selectedMonth}-01`
    : currentJakartaDate()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      {error && (
        <ErrorState
          title="Rekapan keuangan gagal dimuat"
          message={error}
          onRetry={() => void recapsQuery.refetch()}
        />
      )}

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as RecapTab)}
        className="grid gap-4 md:gap-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabsList className="h-10 w-full justify-start sm:w-fit md:h-9">
            <TabsTrigger value="daily" className="px-3">
              Input Harian
            </TabsTrigger>
            <TabsTrigger value="revenue" className="px-3">
              Ringkasan Pendapatan
            </TabsTrigger>
            <TabsTrigger value="expense" className="px-3">
              Ringkasan Pengeluaran
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-md border bg-background p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => stepMonth(-1)}
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                type="button"
                variant={selectedMonth === previousMonth ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setSelectedMonth(previousMonth)}
              >
                Bulan Lalu
              </Button>
              <Button
                type="button"
                variant={selectedMonth === currentMonth ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => setSelectedMonth(currentMonth)}
              >
                Bulan Ini
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => stepMonth(1)}
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
            <Input
              type="month"
              aria-label="Filter bulan rekapan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 w-40 text-sm"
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
          </div>
        </div>

        <TabsContent value="daily" className="grid gap-4 md:gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Nett Income"
              value={<Money value={overall.nettIncome} />}
              hint="Omzet - Tax + GoFood + Shopee Food"
              icon={Banknote}
              tone="good"
            />
            <KpiCard
              label="Total Pengeluaran"
              value={<Money value={overall.totalPengeluaran} />}
              hint="Termasuk Operasional, Gaji, Pajak"
              icon={Receipt}
              tone="neutral"
            />
            <KpiCard
              label="Total Laba / Cash Balancing"
              value={<Money value={overall.laba} />}
              hint={`Selisih Cash: ${overall.selisihCashBalancing === 0 ? 'Rp 0' : overall.selisihCashBalancing > 0 ? `+Rp ${overall.selisihCashBalancing.toLocaleString('id-ID')}` : `-Rp ${Math.abs(overall.selisihCashBalancing).toLocaleString('id-ID')}`}`}
              icon={Wallet}
              tone={overall.laba < 0 ? 'bad' : 'good'}
            />
            <KpiCard
              label="Presentase Profit (Total)"
              value={formatProfitPercent(overall.presentaseProfit)}
              hint="Laba TOTAL / Nett TOTAL"
              icon={Percent}
              tone="neutral"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Rekap Bulanan Otomatis</CardTitle>
              <CardDescription>
                Satu record rekap otomatis per bulan dari akumulasi input harian. Rumus konsisten
                (Desember): Nett = Omzet - Tax + GoFood + Shopee Food; Laba = Cash Balancing = Nett - Total Pengeluaran.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : monthlySummaries.length === 0 ? (
                <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {financeListEmpty.financialRecaps.detail}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table data-testid="monthly-recap-table">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Bulan</TableHead>
                        <TableHead className="text-right">Hari</TableHead>
                        <TableHead className="text-right">Omzet Moka</TableHead>
                        <TableHead className="text-right">Tax</TableHead>
                        <TableHead className="text-right">GoFood</TableHead>
                        <TableHead className="text-right">Shopee Food</TableHead>
                        <TableHead className="text-right">Nett Income</TableHead>
                        <TableHead className="text-right">Total Pengeluaran</TableHead>
                        <TableHead className="text-right">Laba</TableHead>
                        <TableHead className="text-right">Cash Balancing</TableHead>
                        <TableHead className="text-right">Saldo Cash</TableHead>
                        <TableHead className="text-right">Selisih Cash</TableHead>
                        <TableHead className="text-right">Presentase Profit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {monthlySummaries.map((row) => {
                        const isSelected = selectedMonth === row.periodMonth
                        return (
                          <TableRow
                            key={row.periodMonth}
                            data-testid={`monthly-recap-row-${row.periodMonth}`}
                            className={cn(
                              'cursor-pointer',
                              isSelected && 'bg-muted/60',
                            )}
                            onClick={() =>
                              setSelectedMonth((prev) =>
                                prev === row.periodMonth ? '' : row.periodMonth,
                              )
                            }
                          >
                            <TableCell className="font-medium whitespace-nowrap">
                              {formatMonthIndonesian(row.periodMonth)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{row.dayCount}</TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.omzetMoka} />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.tax} />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.gofood} />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.shopeeFood} />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.nettIncome} className="font-semibold" />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.totalPengeluaran} />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah
                                value={row.laba}
                                className={cn('font-semibold', row.laba < 0 && 'text-destructive')}
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah
                                value={row.cashBalancing}
                                className={cn(row.cashBalancing < 0 && 'text-destructive')}
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.saldoCash} />
                            </TableCell>
                            <TableCell className="text-right">
                              <Rupiah value={row.selisihCashBalancing} />
                            </TableCell>
                            <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                              {formatProfitPercent(row.presentaseProfit)}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                    <TableFooter>
                      <TableRow data-testid="monthly-recap-total-row">
                        <TableCell className="font-semibold">TOTAL</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {overall.dayCount}
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.omzetMoka} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.tax} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.gofood} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.shopeeFood} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.nettIncome} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.totalPengeluaran} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah
                            value={overall.laba}
                            className={cn('font-semibold', overall.laba < 0 && 'text-destructive')}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.cashBalancing} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.saldoCash} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={overall.selisihCashBalancing} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatProfitPercent(overall.presentaseProfit)}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid gap-1">
                <CardTitle>Input Harian Rekapan Keuangan</CardTitle>
                <CardDescription>
                  {selectedMonth
                    ? `Menampilkan input harian untuk ${formatMonthIndonesian(selectedMonth)}.`
                    : 'Menampilkan seluruh input harian yang tercatat. Klik baris bulan di atas atau pilih filter bulan.'}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <Button type="button" onClick={openCreate}>
                  <Plus />
                  Tambah Input Harian
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : (
                <DataTable
                  columns={columns}
                  data={filteredDailyRows}
                  searchPlaceholder="Cari tanggal atau catatan…"
                  initialSorting={[{ id: 'entryDate', desc: true }]}
                  emptyTitle={financeListEmpty.financialRecaps.title}
                  emptyDescription={financeListEmpty.financialRecaps.detail}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="revenue" className="grid gap-4 md:gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Nett Income"
              value={<Money value={filteredOverall.nettIncome} />}
              hint={selectedMonth ? formatMonthIndonesian(selectedMonth) : 'Semua bulan tercatat'}
              icon={Banknote}
              tone="good"
            />
            <KpiCard
              label="Total Omzet Moka"
              value={<Money value={filteredOverall.omzetMoka} />}
              hint="Akumulasi kasir Moka"
              icon={Store}
              tone="neutral"
            />
            <KpiCard
              label="GoFood & Shopee Food"
              value={<Money value={filteredOverall.gofood + filteredOverall.shopeeFood} />}
              hint="Akumulasi kanal delivery"
              icon={UtensilsCrossed}
              tone="neutral"
            />
            <KpiCard
              label="Total Tax"
              value={<Money value={filteredOverall.tax} />}
              hint="Pengurang omzet Moka"
              icon={Receipt}
              tone="neutral"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Ringkasan Pendapatan Bulanan</CardTitle>
              <CardDescription>
                {selectedMonth
                  ? `Rincian pendapatan otomatis untuk ${formatMonthIndonesian(selectedMonth)} (Nett Income = Omzet Moka - Tax + GoFood + Shopee Food).`
                  : 'Rincian pendapatan bulanan otomatis dari seluruh input harian (Nett Income = Omzet Moka - Tax + GoFood + Shopee Food).'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : filteredMonthlySummaries.length === 0 ? (
                <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {selectedMonth
                    ? `Belum ada pendapatan tercatat untuk ${formatMonthIndonesian(selectedMonth)}.`
                    : financeListEmpty.revenues.detail}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Bulan</TableHead>
                        <TableHead className="text-right">Hari</TableHead>
                        <TableHead className="text-right">Omzet Moka</TableHead>
                        <TableHead className="text-right">Tax</TableHead>
                        <TableHead className="text-right">GoFood</TableHead>
                        <TableHead className="text-right">Shopee Food</TableHead>
                        <TableHead className="text-right">Nett Income</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMonthlySummaries.map((row) => (
                        <TableRow key={row.periodMonth}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {formatMonthIndonesian(row.periodMonth)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">{row.dayCount}</TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.omzetMoka} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.tax} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.gofood} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.shopeeFood} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.nettIncome} className="font-semibold" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell className="font-semibold">TOTAL</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {filteredOverall.dayCount}
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.omzetMoka} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.tax} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.gofood} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.shopeeFood} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.nettIncome} className="font-semibold" />
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expense" className="grid gap-4 md:gap-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Pengeluaran"
              value={<Money value={filteredOverall.totalPengeluaran} />}
              hint={selectedMonth ? formatMonthIndonesian(selectedMonth) : 'Semua bulan tercatat'}
              icon={Receipt}
              tone="neutral"
            />
            <KpiCard
              label="Operasional"
              value={<Money value={filteredOverall.expenseOperasional} />}
              hint="Belanja & operasional harian"
              icon={Wallet}
              tone="neutral"
            />
            <KpiCard
              label="Gaji"
              value={<Money value={filteredOverall.expenseGaji} />}
              hint="Akumulasi gaji karyawan"
              icon={Banknote}
              tone="neutral"
            />
            <KpiCard
              label="Utilitas, Pajak & Sewa"
              value={
                <Money
                  value={
                    filteredOverall.expenseListrikAir +
                    filteredOverall.expenseWifi +
                    filteredOverall.expensePajak +
                    filteredOverall.expenseIuran +
                    filteredOverall.expenseSewa
                  }
                />
              }
              hint="Listrik/Air, Wifi, Pajak, Iuran, Sewa"
              icon={Percent}
              tone="neutral"
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Ringkasan Pengeluaran Bulanan</CardTitle>
              <CardDescription>
                {selectedMonth
                  ? `Rincian kategori pengeluaran otomatis untuk ${formatMonthIndonesian(selectedMonth)}.`
                  : 'Rincian kategori pengeluaran bulanan otomatis dari seluruh input harian.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : filteredMonthlySummaries.length === 0 ? (
                <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {selectedMonth
                    ? `Belum ada pengeluaran tercatat untuk ${formatMonthIndonesian(selectedMonth)}.`
                    : financeListEmpty.expenses.detail}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Bulan</TableHead>
                        <TableHead className="text-right">Operasional</TableHead>
                        <TableHead className="text-right">Listrik/Air</TableHead>
                        <TableHead className="text-right">My Republik</TableHead>
                        <TableHead className="text-right">Pajak</TableHead>
                        <TableHead className="text-right">Iuran</TableHead>
                        <TableHead className="text-right">Gaji</TableHead>
                        <TableHead className="text-right">Sewa Tempat</TableHead>
                        <TableHead className="text-right">Total Pengeluaran</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMonthlySummaries.map((row) => (
                        <TableRow key={row.periodMonth}>
                          <TableCell className="font-medium whitespace-nowrap">
                            {formatMonthIndonesian(row.periodMonth)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expenseOperasional} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expenseListrikAir} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expenseWifi} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expensePajak} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expenseIuran} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expenseGaji} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.expenseSewa} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Rupiah value={row.totalPengeluaran} className="font-semibold" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell className="font-semibold">TOTAL</TableCell>
                        <TableCell className="text-right">
                          <Rupiah
                            value={filteredOverall.expenseOperasional}
                            className="font-semibold"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah
                            value={filteredOverall.expenseListrikAir}
                            className="font-semibold"
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.expenseWifi} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.expensePajak} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.expenseIuran} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.expenseGaji} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah value={filteredOverall.expenseSewa} className="font-semibold" />
                        </TableCell>
                        <TableCell className="text-right">
                          <Rupiah
                            value={filteredOverall.totalPengeluaran}
                            className="font-semibold"
                          />
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <FinancialRecapFormDialog
        key={formOpen ? (editing?.id ?? 'new') : 'closed'}
        open={formOpen}
        onOpenChange={(nextOpen) => {
          setFormOpen(nextOpen)
          if (!nextOpen) setEditing(null)
        }}
        editing={editing}
        existingRows={dailyRows}
        defaultDate={defaultFormDate}
        onSaved={invalidateFinance}
      />

      <FinancialRecapDeleteDialog
        target={deleting}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleting(null)
        }}
        onDeleted={invalidateFinance}
      />
    </div>
  )
}
