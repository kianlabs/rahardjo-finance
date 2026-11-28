import { Pencil, Trash2 } from 'lucide-react'

import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Button } from '@/components/ui/button'
import type { MonthlyRevenueRow } from '@/lib/finance/revenue'
import { formatMonthIndonesian } from '@/lib/monthly/dateUtils'
import { Rupiah } from './formParts'

const helper = dataColumnHelper<MonthlyRevenueRow>()

interface RevenueColumnActions {
  onEdit?: (row: MonthlyRevenueRow) => void
  onDelete?: (row: MonthlyRevenueRow) => void
}

export function createRevenueColumns(
  actions: RevenueColumnActions = {},
): DataTableColumn<MonthlyRevenueRow>[] {
  const columns: DataTableColumn<MonthlyRevenueRow>[] = [
    helper.accessor((row) => `${row.periodMonth} ${formatMonthIndonesian(row.periodMonth)}`, {
      id: 'periodMonth',
      header: 'Bulan',
      cell: ({ row }) => (
        <div className="grid gap-0.5">
          <span className="font-medium whitespace-nowrap">
            {formatMonthIndonesian(row.original.periodMonth)}
          </span>
          {row.original.notes && (
            <span className="block max-w-52 truncate text-xs text-muted-foreground">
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
  ] as DataTableColumn<MonthlyRevenueRow>[]

  if (actions.onEdit || actions.onDelete) {
    columns.push(
      helper.display({
        id: 'actions',
        header: 'Aksi',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-1">
            {actions.onEdit && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => actions.onEdit?.(row.original)}
                aria-label={`Edit pendapatan ${formatMonthIndonesian(row.original.periodMonth)}`}
              >
                <Pencil className="size-4" />
                <span className="sr-only sm:not-sr-only">Edit</span>
              </Button>
            )}
            {actions.onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => actions.onDelete?.(row.original)}
                aria-label={`Hapus pendapatan ${formatMonthIndonesian(row.original.periodMonth)}`}
              >
                <Trash2 className="size-4" />
                <span className="sr-only sm:not-sr-only">Hapus</span>
              </Button>
            )}
          </div>
        ),
      }) as DataTableColumn<MonthlyRevenueRow>,
    )
  }

  return columns
}
