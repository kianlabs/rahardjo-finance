import { SlidersHorizontal } from 'lucide-react'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Button } from '@/components/ui/button'
import type { MonthlyItemUsage } from '@/lib/monthly/types'
import { MonthlyStatusBadge } from './MonthlyStatusBadge'

export type MonthlyTab = 'ringkasan' | 'sold' | 'kalibrasi' | 'hpp'

const helper = dataColumnHelper<MonthlyItemUsage>()
const qty = (value: number) => value.toLocaleString('id-ID')
const right = { align: 'right' as const }
type Column = DataTableColumn<MonthlyItemUsage>

const itemColumn = helper.accessor((row) => `${row.itemName} ${row.itemCode} ${row.categoryName}`, {
  id: 'item',
  header: 'Item',
  cell: ({ row }) => (
    <div className="grid min-w-40">
      <span className="font-medium">{row.original.itemName}</span>
      <span className="text-xs text-muted-foreground">{row.original.categoryName}</span>
    </div>
  ),
}) as Column

const soldColumn = helper.accessor('soldQty', {
  header: 'Terjual',
  meta: right,
  cell: ({ getValue }) => qty(getValue()),
}) as Column

const calibrationColumn = helper.accessor('calibrationQty', {
  header: 'Kalibrasi',
  meta: right,
  cell: ({ getValue }) => qty(getValue()),
}) as Column

const hppColumn = helper.accessor('totalUsage', {
  header: 'Total pemakaian (HPP)',
  meta: right,
  cell: ({ getValue }) => <span className="font-semibold">{qty(getValue())}</span>,
}) as Column

const limitColumns = [
  helper.accessor('unitSymbol', {
    header: 'Satuan',
    enableSorting: false,
    cell: ({ getValue }) => <span className="text-muted-foreground">{getValue() || '-'}</span>,
  }),
  helper.accessor((row) => row.monthlyUsageLimit ?? -1, {
    id: 'limit',
    header: 'Batas bulanan',
    meta: right,
    cell: ({ row }) => (row.original.monthlyUsageLimit !== null ? qty(row.original.monthlyUsageLimit) : '-'),
  }),
  helper.accessor((row) => row.percentageOfLimit ?? -1, {
    id: 'percent',
    header: '% batas',
    meta: right,
    cell: ({ row }) =>
      row.original.percentageOfLimit !== null ? `${row.original.percentageOfLimit.toFixed(1)}%` : '-',
  }),
  helper.accessor('status', {
    header: 'Status',
    cell: ({ getValue }) => <MonthlyStatusBadge status={getValue()} />,
  }),
] as Column[]

function editColumn(onEdit: (item: MonthlyItemUsage) => void): Column {
  return helper.display({
    id: 'action',
    header: () => <span className="sr-only">Aksi</span>,
    cell: ({ row }) => (
      <Button variant="outline" size="sm" onClick={() => onEdit(row.original)}>
        <SlidersHorizontal />
        Atur batas
      </Button>
    ),
  }) as Column
}

export function buildMonthlyColumns(tab: MonthlyTab, onEdit?: (item: MonthlyItemUsage) => void): Column[] {
  const showAll = tab === 'ringkasan'
  return [
    itemColumn,
    ...(showAll || tab === 'sold' ? [soldColumn] : []),
    ...(showAll || tab === 'kalibrasi' ? [calibrationColumn] : []),
    ...(showAll || tab === 'hpp' ? [hppColumn] : []),
    ...limitColumns,
    ...(onEdit ? [editColumn(onEdit)] : []),
  ]
}
