import { ArrowRightLeft } from 'lucide-react'

import { Money } from '@/components/common/Money'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { GroupedStockItem, StockStatus } from '@/types/warehouse'

export const STOCK_STATUS: Record<StockStatus, { label: string; variant: 'good' | 'warn' | 'bad' }> = {
  aman: { label: 'Aman', variant: 'good' },
  restock: { label: 'Perlu restock', variant: 'warn' },
  habis: { label: 'Habis', variant: 'bad' },
}

const helper = dataColumnHelper<GroupedStockItem>()
const qty = (value: number) => value.toLocaleString('id-ID')

export function buildStockColumns(
  showCosts: boolean,
  onTransfer: (item: GroupedStockItem) => void,
): DataTableColumn<GroupedStockItem>[] {
  const base = [
    helper.accessor('itemName', {
      header: 'Item',
      cell: ({ row }) => (
        <div className="grid min-w-40">
          <span className="font-medium">{row.original.itemName}</span>
          <span className="text-xs text-muted-foreground">
            {row.original.itemCode} · {row.original.categoryName}
          </span>
        </div>
      ),
    }),
    helper.accessor('warehouseStock', {
      header: 'Gudang',
      meta: { align: 'right' },
      cell: ({ row }) => `${qty(row.original.warehouseStock)} ${row.original.baseUnit}`,
    }),
    helper.accessor('barStock', {
      header: 'Bar',
      meta: { align: 'right' },
      cell: ({ row }) => `${qty(row.original.barStock)} ${row.original.baseUnit}`,
    }),
    helper.accessor('minStockAlert', {
      header: 'Batas min',
      meta: { align: 'right' },
      cell: ({ row }) => `${qty(row.original.minStockAlert)} ${row.original.baseUnit}`,
    }),
    helper.accessor('status', {
      header: 'Status',
      cell: ({ getValue }) => {
        const status = STOCK_STATUS[getValue()]
        return <Badge variant={status.variant}>{status.label}</Badge>
      },
    }),
  ] as DataTableColumn<GroupedStockItem>[]

  const costs = [
    helper.accessor('pricePerUnit', {
      header: 'Harga/unit',
      meta: { align: 'right' },
      cell: ({ row }) =>
        row.original.pricePerUnit === undefined ? '—' : <Money value={row.original.pricePerUnit} />,
    }),
    helper.accessor('totalValue', {
      header: 'Nilai',
      meta: { align: 'right' },
      cell: ({ row }) => (row.original.totalValue === undefined ? '—' : <Money value={row.original.totalValue} />),
    }),
  ] as DataTableColumn<GroupedStockItem>[]

  const action = helper.display({
    id: 'action',
    header: () => <span className="sr-only">Aksi</span>,
    cell: ({ row }) => (
      <Button
        variant="outline"
        size="sm"
        onClick={() => onTransfer(row.original)}
        disabled={row.original.warehouseStock <= 0}
        title={row.original.warehouseStock <= 0 ? 'Stok gudang kosong' : 'Ambil dari gudang ke bar'}
      >
        <ArrowRightLeft />
        Ambil
      </Button>
    ),
  }) as DataTableColumn<GroupedStockItem>

  return [...base, ...(showCosts ? costs : []), action]
}
