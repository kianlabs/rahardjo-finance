import { Money } from '@/components/common/Money'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import type { ItemRow } from '@/lib/master/data'
import { ActionHeader, ActiveBadge, RowActions } from './masterCells'

const helper = dataColumnHelper<ItemRow>()
const qty = (value: number) => value.toLocaleString('id-ID')

interface ItemColumnOptions {
  busy: boolean
  canEdit: boolean
  isAdmin: boolean
  onEdit: (row: ItemRow) => void
  onToggle: (id: string, isActive: boolean) => void
}

export function buildItemColumns({ busy, canEdit, isAdmin, onEdit, onToggle }: ItemColumnOptions): DataTableColumn<ItemRow>[] {
  const base = [
    helper.accessor('code', { header: 'Kode', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> }),
    helper.accessor('name', { header: 'Nama', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
    helper.accessor('categoryName', { header: 'Kategori' }),
    helper.accessor('baseUnitSymbol', { header: 'Satuan dasar' }),
    helper.accessor('minStockAlert', {
      header: 'Stok min',
      meta: { align: 'right' },
      cell: ({ row }) => `${qty(row.original.minStockAlert)} ${row.original.baseUnitSymbol}`,
    }),
  ] as DataTableColumn<ItemRow>[]

  const finance = [
    helper.accessor('defaultUnitCost', {
      header: 'Harga acuan',
      meta: { align: 'right' },
      cell: ({ getValue }) => <Money value={getValue()} />,
    }),
    helper.accessor((row) => row.monthlyUsageLimit ?? -1, {
      id: 'monthlyUsageLimit',
      header: 'Batas / bulan',
      meta: { align: 'right' },
      cell: ({ row }) =>
        row.original.monthlyUsageLimit == null ? '—' : `${qty(row.original.monthlyUsageLimit)} ${row.original.baseUnitSymbol}`,
    }),
  ] as DataTableColumn<ItemRow>[]

  const status = helper.accessor((row) => (row.isActive ? 'Aktif' : 'Nonaktif'), {
    id: 'status',
    header: 'Status',
    cell: ({ row }) => <ActiveBadge isActive={row.original.isActive} />,
  }) as DataTableColumn<ItemRow>

  const action = helper.display({
    id: 'action',
    header: ActionHeader,
    cell: ({ row }) => (
      <RowActions
        label={row.original.name}
        busy={busy}
        onEdit={() => onEdit(row.original)}
        isActive={row.original.isActive}
        onToggle={() => onToggle(row.original.id, !row.original.isActive)}
      />
    ),
  }) as DataTableColumn<ItemRow>

  return [...base, ...(isAdmin ? finance : []), status, ...(canEdit ? [action] : [])]
}
