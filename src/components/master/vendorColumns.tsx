import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import type { VendorRow } from '@/lib/master/data'
import { ActionHeader, ActiveBadge, RowActions } from './masterCells'

const helper = dataColumnHelper<VendorRow>()

interface VendorColumnOptions {
  busy: boolean
  canEdit: boolean
  onEdit: (row: VendorRow) => void
  onToggle: (id: string, isActive: boolean) => void
}

export function buildVendorColumns({ busy, canEdit, onEdit, onToggle }: VendorColumnOptions): DataTableColumn<VendorRow>[] {
  const base = [
    helper.accessor('name', { header: 'Nama', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
    helper.accessor((row) => row.contactPerson ?? '', { id: 'contactPerson', header: 'Kontak', cell: ({ getValue }) => getValue() || '—' }),
    helper.accessor((row) => row.phone ?? '', { id: 'phone', header: 'Telepon', cell: ({ getValue }) => <span className="num">{getValue() || '—'}</span> }),
    helper.accessor((row) => row.address ?? '', {
      id: 'address',
      header: 'Alamat',
      cell: ({ getValue }) => <span className="block max-w-xs truncate" title={getValue()}>{getValue() || '—'}</span>,
    }),
    helper.accessor((row) => (row.isActive ? 'Aktif' : 'Nonaktif'), {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => <ActiveBadge isActive={row.original.isActive} />,
    }),
  ] as DataTableColumn<VendorRow>[]

  if (!canEdit) return base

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
  }) as DataTableColumn<VendorRow>

  return [...base, action]
}
