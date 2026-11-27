import { Pencil, Trash2 } from 'lucide-react'

import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Rupiah } from '@/components/finance/formParts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatQuantity } from '@/lib/finance/money'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'
import type { WarehouseStockRow, WarehouseStockStatus } from '@/lib/warehouse/warehouseStock'
import { cn } from '@/lib/utils'

const helper = dataColumnHelper<WarehouseStockRow>()

export const WAREHOUSE_STATUS_BADGE: Record<
  WarehouseStockStatus,
  { label: string; variant: 'good' | 'warn' }
> = {
  aman: { label: 'Aman', variant: 'good' },
  restock: { label: 'Perlu Restock', variant: 'warn' },
}

interface WarehouseStockColumnActions {
  onEdit: (row: WarehouseStockRow) => void
  onDelete: (row: WarehouseStockRow) => void
}

function renderOptionalRupiah(value: number | null, className?: string) {
  if (value === null) {
    return <span className="text-muted-foreground">—</span>
  }
  return <Rupiah value={value} className={className} />
}

export function createWarehouseStockColumns({
  onEdit,
  onDelete,
}: WarehouseStockColumnActions): DataTableColumn<WarehouseStockRow>[] {
  return [
    helper.accessor(
      (row) =>
        [row.itemCode, row.itemName, row.categoryName, row.supplierName, row.notes]
          .filter(Boolean)
          .join(' '),
      {
        id: 'itemName',
        header: 'Kode & Nama Barang',
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="grid min-w-40 gap-0.5">
              <span className="font-medium">{item.itemName}</span>
              <span className="text-xs text-muted-foreground">
                {item.itemCode || '—'} · {item.categoryName} · {item.unitSymbol}
              </span>
            </div>
          )
        },
      },
    ),
    helper.accessor('openingStock', {
      header: 'Stok Awal',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap num">
          {formatQuantity(row.original.openingStock)}{' '}
          <span className="text-xs text-muted-foreground">{row.original.unitSymbol}</span>
        </span>
      ),
    }),
    helper.accessor('stockIn', {
      header: 'Barang Masuk',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap num">
          {formatQuantity(row.original.stockIn)}{' '}
          <span className="text-xs text-muted-foreground">{row.original.unitSymbol}</span>
        </span>
      ),
    }),
    helper.accessor('stockOut', {
      header: 'Barang Keluar',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span className="whitespace-nowrap num">
          {formatQuantity(row.original.stockOut)}{' '}
          <span className="text-xs text-muted-foreground">{row.original.unitSymbol}</span>
        </span>
      ),
    }),
    helper.accessor('endingStock', {
      header: 'Stok Akhir',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <span
          className={cn(
            'whitespace-nowrap font-semibold num',
            row.original.endingStock < 0 && 'text-destructive',
          )}
        >
          {formatQuantity(row.original.endingStock)}{' '}
          <span className="text-xs font-normal text-muted-foreground">
            {row.original.unitSymbol}
          </span>
        </span>
      ),
    }),
    helper.accessor('status', {
      header: 'Status Stok',
      cell: ({ getValue }) => {
        const meta = WAREHOUSE_STATUS_BADGE[getValue()]
        return <Badge variant={meta.variant}>{meta.label}</Badge>
      },
    }),
    helper.accessor((row) => row.unitPrice ?? -1, {
      id: 'unitPrice',
      header: 'Harga per Unit',
      meta: { align: 'right' },
      cell: ({ row }) => renderOptionalRupiah(row.original.unitPrice),
    }),
    helper.accessor((row) => row.totalValue ?? Number.NEGATIVE_INFINITY, {
      id: 'totalValue',
      header: 'Total Nilai Stok',
      meta: { align: 'right' },
      cell: ({ row }) =>
        renderOptionalRupiah(
          row.original.totalValue,
          cn(
            'font-semibold',
            row.original.totalValue !== null && row.original.totalValue < 0 && 'text-destructive',
          ),
        ),
    }),
    helper.accessor((row) => row.expiryDate ?? '', {
      id: 'expiryDate',
      header: 'Tgl Kadaluarsa',
      cell: ({ row }) =>
        row.original.expiryDate ? (
          <span className="whitespace-nowrap">
            {formatDateIndonesian(row.original.expiryDate)}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    }),
    helper.accessor((row) => row.supplierName ?? '', {
      id: 'supplierName',
      header: 'Nama Pemasok',
      cell: ({ row }) =>
        row.original.supplierName ? (
          <span>{row.original.supplierName}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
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
            aria-label={`Edit stok gudang ${row.original.itemName}`}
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
            aria-label={`Hapus stok gudang ${row.original.itemName}`}
          >
            <Trash2 className="size-4" />
            <span className="sr-only sm:not-sr-only">Hapus</span>
          </Button>
        </div>
      ),
    }),
  ] as DataTableColumn<WarehouseStockRow>[]
}
