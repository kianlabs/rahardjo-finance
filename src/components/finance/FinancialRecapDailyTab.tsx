import { Banknote, Percent, Plus, Receipt, Wallet } from 'lucide-react'

import { FormulaTooltip } from '@/components/common/FormulaTooltip'
import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { DataTable } from '@/components/data-table/DataTable'
import type { DataTableColumn } from '@/components/data-table/features'
import { ExcelToolbar } from '@/components/excel/ExcelToolbar'
import { Rupiah } from '@/components/finance/formParts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/states'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  formatProfitPercent,
  type DailyFinancialRecapRow,
  type MonthlyFinancialRecapSummary,
  type OverallFinancialRecapTotal,
} from '@/lib/finance/financialRecap'
import { financeListEmpty } from '@/lib/finance/gaps'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { cn } from '@/lib/utils'

interface FinancialRecapDailyTabProps {
  overall: OverallFinancialRecapTotal
  monthlySummaries: MonthlyFinancialRecapSummary[]
  filteredDailyRows: DailyFinancialRecapRow[]
  columns: DataTableColumn<DailyFinancialRecapRow>[]
  selectedMonth: string
  isLoading: boolean
  onToggleMonth: (periodMonth: string) => void
  onOpenCreate: () => void
  onExportExcel: () => Promise<void>
  onDownloadTemplate: () => Promise<void>
  onOpenImport: () => void
}

export function FinancialRecapDailyTab({
  overall,
  monthlySummaries,
  filteredDailyRows,
  columns,
  selectedMonth,
  isLoading,
  onToggleMonth,
  onOpenCreate,
  onExportExcel,
  onDownloadTemplate,
  onOpenImport,
}: FinancialRecapDailyTabProps) {
  return (
    <>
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
          label="Surplus Kas (Sebelum HPP)"
          value={<Money value={overall.laba} />}
          hint={
            <span className="inline-flex items-center gap-1">
              <span>
                Selisih Cash: {overall.selisihCashBalancing === 0 ? 'Rp 0' : overall.selisihCashBalancing > 0 ? `+Rp ${overall.selisihCashBalancing.toLocaleString('id-ID')}` : `-Rp ${Math.abs(overall.selisihCashBalancing).toLocaleString('id-ID')}`}
              </span>
              <FormulaTooltip
                title="Surplus Kas (Sebelum HPP)"
                formula="Surplus Kas = Nett Income − Total Pengeluaran"
                description="Arus kas sebelum HPP bahan baku & insentif. Untuk Laba Bersih resmi setelah HPP, lihat menu Laba Rugi & HPP."
              />
            </span>
          }
          icon={Wallet}
          tone={overall.laba < 0 ? 'bad' : 'good'}
        />
        <KpiCard
          label="Rasio Surplus Kas"
          value={formatProfitPercent(overall.presentaseProfit)}
          hint="Surplus Kas ÷ Nett Income (sebelum HPP)"
          icon={Percent}
          tone="neutral"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rekap Bulanan Otomatis</CardTitle>
          <CardDescription>
            Satu record rekap otomatis per bulan dari akumulasi input harian. Nett Income = Omzet − Tax + GoFood + Shopee Food; Surplus Kas = Nett Income − Total Pengeluaran (sebelum HPP bahan baku).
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
                    <TableHead className="text-right">Surplus Kas</TableHead>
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
                        onClick={() => onToggleMonth(row.periodMonth)}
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
            <ExcelToolbar
              onExport={onExportExcel}
              exportDisabled={isLoading || filteredDailyRows.length === 0}
              canImport
              onDownloadTemplate={onDownloadTemplate}
              onOpenImport={onOpenImport}
            />
            <Button type="button" onClick={onOpenCreate}>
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
    </>
  )
}
