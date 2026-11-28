import { Pencil, Trash2 } from 'lucide-react'

import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Button } from '@/components/ui/button'
import {
  formatProfitPercent,
  type DailyFinancialRecapRow,
} from '@/lib/finance/financialRecap'
import { cn } from '@/lib/utils'
import { Rupiah } from './formParts'

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function formatEntryDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  return dateFormatter.format(new Date(Date.UTC(y, m - 1, d)))
}

const helper = dataColumnHelper<DailyFinancialRecapRow>()

interface FinancialRecapColumnActions {
  onEdit: (row: DailyFinancialRecapRow) => void
  onDelete: (row: DailyFinancialRecapRow) => void
}

export function createFinancialRecapColumns({
  onEdit,
  onDelete,
}: FinancialRecapColumnActions): DataTableColumn<DailyFinancialRecapRow>[] {
  return [
    helper.accessor((row) => `${row.entryDate} ${formatEntryDate(row.entryDate)} ${row.notes ?? ''}`, {
      id: 'entryDate',
      header: 'Tanggal',
      cell: ({ row }) => (
        <div className="grid gap-0.5">
          <span className="font-medium whitespace-nowrap">
            {formatEntryDate(row.original.entryDate)}
          </span>
          {row.original.notes && (
            <span className="block max-w-44 truncate text-xs text-muted-foreground">
              {row.original.notes}
            </span>
          )}
        </div>
      ),
    }),
    helper.accessor('omzetMoka', {
      header: 'Omzet Moka',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.omzetMoka} />,
    }),
    helper.accessor('tax', {
      header: 'Tax',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.tax} />,
    }),
    helper.accessor('gofood', {
      header: 'GoFood',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.gofood} />,
    }),
    helper.accessor('shopeeFood', {
      header: 'Shopee Food',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.shopeeFood} />,
    }),
    helper.accessor('nettIncome', {
      header: 'Nett Income',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.nettIncome} className="font-semibold" />,
    }),
    helper.accessor('totalPengeluaran', {
      header: 'Total Pengeluaran',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.totalPengeluaran} />,
    }),
    helper.accessor('laba', {
      header: 'Laba',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <Rupiah
          value={row.original.laba}
          className={cn(
            'font-semibold',
            row.original.laba < 0 && 'text-destructive',
          )}
        />
      ),
    }),
    helper.accessor('saldoCash', {
      header: 'Saldo Cash',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.saldoCash} />,
    }),
    helper.accessor('selisihCashBalancing', {
      header: 'Selisih Cash',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <Rupiah
          value={row.original.selisihCashBalancing}
          className={cn(
            row.original.selisihCashBalancing !== 0 && 'font-medium',
          )}
        />
      ),
    }),
    helper.accessor('presentaseProfit', {
      header: 'Profit %',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="tabular-nums whitespace-nowrap">
          {formatProfitPercent(row.original.presentaseProfit)}
        </span>
      ),
    }),
    helper.display({
      id: 'actions',
      header: 'Aksi',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onEdit(row.original)}
            aria-label={`Edit rekapan ${row.original.entryDate}`}
          >
            <Pencil className="size-4" />
            <span className="sr-only sm:not-sr-only">Edit</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => onDelete(row.original)}
            aria-label={`Hapus rekapan ${row.original.entryDate}`}
          >
            <Trash2 className="size-4" />
            <span className="sr-only sm:not-sr-only">Hapus</span>
          </Button>
        </div>
      ),
    }),
  ] as DataTableColumn<DailyFinancialRecapRow>[]
}
