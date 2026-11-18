import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import type { ExpenseRow } from '@/lib/finance/api'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'
import { Rupiah } from './formParts'

const helper = dataColumnHelper<ExpenseRow>()

export const expenseColumns = [
  helper.accessor('expenseDate', {
    header: 'Tanggal',
    cell: ({ row }) => <span className="whitespace-nowrap num">{formatDateIndonesian(row.original.expenseDate)}</span>,
  }),
  helper.accessor('categoryName', {
    header: 'Kategori',
    cell: ({ row }) => <span className="font-medium">{row.original.categoryName}</span>,
  }),
  helper.accessor('amount', {
    header: 'Jumlah',
    meta: { align: 'right' },
    cell: ({ row }) => <Rupiah value={row.original.amount} />,
  }),
  helper.accessor((row) => row.paymentReference || row.notes || '', {
    id: 'reference',
    header: 'Referensi / catatan',
    enableSorting: false,
    cell: ({ row }) => (
      <span className="block max-w-64 truncate text-muted-foreground">
        {row.original.paymentReference || row.original.notes || '—'}
      </span>
    ),
  }),
] as DataTableColumn<ExpenseRow>[]
