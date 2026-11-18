import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Badge } from '@/components/ui/badge'
import type { HppItemView } from '@/lib/finance/calc'
import { formatQuantity } from '@/lib/finance/money'
import { Rupiah } from './formParts'

const helper = dataColumnHelper<HppItemView>()

export function buildHppItemColumns(totalHpp: number | null): DataTableColumn<HppItemView>[] {
  return [
    helper.accessor('itemName', {
      header: 'Item',
      cell: ({ row }) => <span className="font-medium">{row.original.itemName}</span>,
    }),
    helper.accessor('consumedBaseQty', {
      header: 'Konsumsi',
      meta: { align: 'right' },
      cell: ({ row }) => formatQuantity(row.original.consumedBaseQty),
    }),
    helper.accessor((row) => row.weightedAverageCost ?? -1, {
      id: 'weightedAverageCost',
      header: 'Biaya rata-rata',
      meta: { align: 'right' },
      cell: ({ row }) =>
        row.original.weightedAverageCost === null ? (
          <Badge variant="warn">Belum ada biaya perolehan</Badge>
        ) : (
          <Rupiah value={row.original.weightedAverageCost} />
        ),
    }),
    helper.accessor((row) => row.actualHpp ?? -1, {
      id: 'actualHpp',
      header: 'HPP aktual',
      meta: { align: 'right' },
      cell: ({ row }) =>
        row.original.actualHpp === null ? (
          <span className="text-muted-foreground">Belum dihitung</span>
        ) : (
          <Rupiah value={row.original.actualHpp} />
        ),
    }),
    helper.display({
      id: 'share',
      header: 'Porsi',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const hpp = row.original.actualHpp
        if (hpp === null || totalHpp === null || totalHpp <= 0) return '—'
        return `${((hpp / totalHpp) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`
      },
    }),
  ] as DataTableColumn<HppItemView>[]
}
