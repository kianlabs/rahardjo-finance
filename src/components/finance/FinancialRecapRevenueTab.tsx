import { Banknote, Receipt, Store, UtensilsCrossed } from 'lucide-react'

import { KpiCard } from '@/components/common/KpiCard'
import { Money } from '@/components/common/Money'
import { Rupiah } from '@/components/finance/formParts'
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

interface FinancialRecapRevenueTabProps {
  filteredOverall: OverallFinancialRecapTotal
  filteredMonthlySummaries: MonthlyFinancialRecapSummary[]
  selectedMonth: string
  isLoading: boolean
}

export function FinancialRecapRevenueTab({
  filteredOverall,
  filteredMonthlySummaries,
  selectedMonth,
  isLoading,
}: FinancialRecapRevenueTabProps) {
  return (
    <>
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
    </>
  )
}
