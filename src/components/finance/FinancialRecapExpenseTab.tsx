import { Banknote, Percent, Receipt, Wallet } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { ExpenseCategoryManager } from '@/components/finance/ExpenseCategoryManager'
import { Rupiah } from '@/components/finance/formParts'
import { useInvalidateFinance } from '@/components/finance/useInvalidateFinance'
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
import type {
  MonthlyFinancialRecapSummary,
  OverallFinancialRecapTotal,
} from '@/lib/finance/financialRecap'
import { financeListEmpty } from '@/lib/finance/gaps'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { useExpenseCategoriesQuery } from '@/queries/finance'

interface FinancialRecapExpenseTabProps {
  filteredOverall: OverallFinancialRecapTotal
  filteredMonthlySummaries: MonthlyFinancialRecapSummary[]
  selectedMonth: string
  isLoading: boolean
}

export function FinancialRecapExpenseTab({
  filteredOverall,
  filteredMonthlySummaries,
  selectedMonth,
  isLoading,
}: FinancialRecapExpenseTabProps) {
  const categoriesQuery = useExpenseCategoriesQuery()
  const invalidateFinance = useInvalidateFinance()

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total Pengeluaran"
          value={<Money value={filteredOverall.totalPengeluaran} />}
          hint={selectedMonth ? formatMonthIndonesian(selectedMonth) : 'Semua bulan tercatat'}
          icon={Receipt}
          tone="neutral"
        />
        <KpiCard
          label="Operasional (Non-Bahan)"
          value={<Money value={filteredOverall.expenseOperasional} />}
          hint="Biaya operasional harian di luar bahan baku HPP"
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

      <ExpenseCategoryManager
        categories={categoriesQuery.data ?? []}
        isLoading={categoriesQuery.isPending}
        onChanged={invalidateFinance}
      />
    </>
  )
}
