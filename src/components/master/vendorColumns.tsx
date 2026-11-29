import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import type { VendorRow } from '@/lib/master/data'
import { ActionHeader, RowActions } from './masterCells'

const helper = dataColumnHelper<VendorRow>()

interface VendorColumnOptions {
  busy: boolean
  canEdit: boolean
  canDelete: boolean
  onEdit: (row: VendorRow) => void
  onDelete: (row: VendorRow) => void
}

export function buildVendorColumns({
  busy,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: VendorColumnOptions): DataTableColumn<VendorRow>[] {
  const base = [
    helper.accessor('name', { header: 'Nama', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
    helper.accessor((row) => row.contactPerson ?? '', { id: 'contactPerson', header: 'Kontak', cell: ({ getValue }) => getValue() || '—' }),
    helper.accessor((row) => row.phone ?? '', { id: 'phone', header: 'Telepon', cell: ({ getValue }) => <span className="num">{getValue() || '—'}</span> }),
    helper.accessor((row) => row.address ?? '', {
      id: 'address',
      header: 'Alamat',
      cell: ({ getValue }) => <span className="block max-w-xs truncate" title={getValue()}>{getValue() || '—'}</span>,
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
        onDelete={canDelete ? () => onDelete(row.original) : undefined}
      />
    ),
  }) as DataTableColumn<VendorRow>

  return [...base, action]
}
