import { Pencil, Trash2 } from 'lucide-react'

import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Button } from '@/components/ui/button'
import { formatQuantity } from '@/lib/finance/money'
import type { MonthlyPurchaseRow } from '@/lib/finance/monthlyPurchase'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'
import { Rupiah } from './formParts'

const helper = dataColumnHelper<MonthlyPurchaseRow>()

interface MonthlyPurchaseColumnActions {
  onEdit: (row: MonthlyPurchaseRow) => void
  onDelete: (row: MonthlyPurchaseRow) => void
}

function renderOptionalRupiah(value: number | null, className?: string) {
  if (value === null) {
    return <span className="text-muted-foreground">—</span>
  }
  return <Rupiah value={value} className={className} />
}

export function createMonthlyPurchaseColumns({
  onEdit,
  onDelete,
}: MonthlyPurchaseColumnActions): DataTableColumn<MonthlyPurchaseRow>[] {
  return [
    helper.accessor(
      (row) =>
        [row.itemName, row.itemCode, row.qtyProduct, row.vendor, row.paidBy, row.notes]
          .filter(Boolean)
          .join(' '),
      {
        id: 'itemName',
        header: 'Item',
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="grid gap-0.5">
              <span className="font-medium">{item.itemName}</span>
              <span className="text-xs text-muted-foreground">
                Satuan: {item.unitSymbol}
                {item.qtyProduct ? ` · ${item.qtyProduct}` : ''}
              </span>
              {item.notes && (
                <span className="block max-w-52 truncate text-xs text-muted-foreground">
                  {item.notes}
                </span>
              )}
            </div>
          )
        },
      },
    ),
    helper.accessor('plannedQty', {
      header: 'Rencana Pembelian',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap num">
          {formatQuantity(row.original.plannedQty)}{' '}
          <span className="text-xs text-muted-foreground">{row.original.unitSymbol}</span>
        </span>
      ),
    }),
    helper.accessor((row) => row.unitPrice ?? -1, {
      id: 'unitPrice',
      header: 'Harga Satuan',
      meta: { align: 'right' },
      cell: ({ row }) => renderOptionalRupiah(row.original.unitPrice),
    }),
    helper.accessor((row) => row.totalPrice ?? -1, {
      id: 'totalPrice',
      header: 'Harga Total',
      meta: { align: 'right' },
      cell: ({ row }) => renderOptionalRupiah(row.original.totalPrice),
    }),
    helper.accessor((row) => row.budget ?? -1, {
      id: 'budget',
      header: 'Budget',
      meta: { align: 'right' },
      cell: ({ row }) => renderOptionalRupiah(row.original.budget),
    }),
    helper.accessor('cost', {
      header: 'Cost',
      meta: { align: 'right' },
      cell: ({ row }) => <Rupiah value={row.original.cost} className="font-semibold" />,
    }),
    helper.accessor('actualQty', {
      header: 'Realisasi Pembelian',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap num">
          {formatQuantity(row.original.actualQty)}{' '}
          <span className="text-xs text-muted-foreground">{row.original.unitSymbol}</span>
        </span>
      ),
    }),
    helper.accessor((row) => row.transactionDate ?? '', {
      id: 'transactionDate',
      header: 'Tgl Transaksi',
      cell: ({ row }) =>
        row.original.transactionDate ? (
          <span className="whitespace-nowrap">
            {formatDateIndonesian(row.original.transactionDate)}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    }),
    helper.accessor((row) => `${row.vendor ?? ''} ${row.paidBy ?? ''}`.trim(), {
      id: 'vendor',
      header: 'Vendor / Paid by',
      cell: ({ row }) => {
        const { vendor, paidBy } = row.original
        if (!vendor && !paidBy) {
          return <span className="text-muted-foreground">—</span>
        }
        return (
          <div className="grid gap-0.5">
            <span>{vendor || '—'}</span>
            {paidBy && <span className="text-xs text-muted-foreground">Paid by: {paidBy}</span>}
          </div>
        )
      },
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
            aria-label={`Edit belanja ${row.original.itemName}`}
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
            aria-label={`Hapus belanja ${row.original.itemName}`}
          >
            <Trash2 className="size-4" />
            <span className="sr-only sm:not-sr-only">Hapus</span>
          </Button>
        </div>
      ),
    }),
  ] as DataTableColumn<MonthlyPurchaseRow>[]
}
