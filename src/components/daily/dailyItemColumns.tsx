import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Badge } from '@/components/ui/badge'
import type { DailyItemRow } from '@/lib/daily/aggregate'

const helper = dataColumnHelper<DailyItemRow>()
const qty = (value: number) => value.toLocaleString('id-ID')
const qtyOrDash = (value: number) => (value ? qty(value) : '–')
const right = { align: 'right' as const }

function renderHandover(row: DailyItemRow) {
  if (!row.hasMismatch) return <Badge variant="good">Cocok</Badge>
  return (
    <div className="grid justify-items-start gap-1">
      <Badge variant="warn">Selisih</Badge>
      <span className="text-xs text-muted-foreground num">
        Closing S1 {row.shift1ClosingQty ?? '–'} ≠ Opening S2 {row.shift2OpeningQty ?? '–'}
      </span>
    </div>
  )
}

export const dailyItemColumns = [
  helper.accessor((row) => `${row.itemName} ${row.itemCode}`, {
    id: 'item',
    header: 'Item',
    cell: ({ row }) => (
      <div className="grid min-w-36">
        <span className="font-medium">{row.original.itemName}</span>
        <span className="text-xs text-muted-foreground">{row.original.itemCode}</span>
      </div>
    ),
  }),
  helper.accessor('unitSymbol', {
    header: 'Satuan',
    enableSorting: false,
    cell: ({ getValue }) => <span className="text-muted-foreground">{getValue() || '—'}</span>,
  }),
  helper.accessor('openingQty', { header: 'Open', meta: right, cell: ({ getValue }) => qty(getValue()) }),
  helper.accessor('incoming1Qty', {
    header: 'Incoming 1',
    meta: right,
    cell: ({ getValue }) => qtyOrDash(getValue()),
  }),
  helper.accessor('incoming2Qty', {
    header: 'Incoming 2',
    meta: right,
    cell: ({ getValue }) => qtyOrDash(getValue()),
  }),
  helper.accessor('soldQty', { header: 'Terjual', meta: right, cell: ({ getValue }) => qtyOrDash(getValue()) }),
  helper.accessor('calibrationQty', {
    header: 'Kalibrasi',
    meta: right,
    cell: ({ getValue }) => qtyOrDash(getValue()),
  }),
  helper.accessor('wasteQty', {
    header: 'Rusak',
    meta: right,
    cell: ({ row }) => (
      <div className="grid justify-items-end">
        <span>{qtyOrDash(row.original.wasteQty)}</span>
        {row.original.wasteReasons.map((reason) => (
          <span key={reason} className="max-w-48 text-xs font-sans text-muted-foreground">
            {reason}
          </span>
        ))}
      </div>
    ),
  }),
  helper.accessor('closingQty', {
    header: 'Close',
    meta: right,
    cell: ({ getValue }) => <span className="font-semibold">{qty(getValue())}</span>,
  }),
  helper.accessor((row) => (row.hasMismatch ? 1 : 0), {
    id: 'handover',
    header: 'Serah terima',
    cell: ({ row }) => renderHandover(row.original),
  }),
] as DataTableColumn<DailyItemRow>[]
