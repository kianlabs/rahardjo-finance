import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { formatMovementBadge, type AuditRecord } from '@/lib/audit/auditLog'
import { cn } from '@/lib/utils'

const helper = dataColumnHelper<AuditRecord>()

// Global search covers these accessors: no. mutasi, tipe, referensi, rincian, catatan.
export const auditColumns = [
  helper.accessor('occurredAt', {
    header: 'Waktu',
    enableGlobalFilter: false,
    cell: ({ row }) => <span className="whitespace-nowrap text-muted-foreground num">{row.original.formattedDate}</span>,
  }),
  helper.accessor('movementNumber', {
    header: 'No. mutasi',
    cell: ({ getValue }) => <span className="whitespace-nowrap font-mono text-xs font-medium">{getValue()}</span>,
  }),
  helper.accessor('movementTypeLabel', {
    header: 'Tipe mutasi',
    cell: ({ row }) => {
      const badge = formatMovementBadge(row.original.movementType)
      return (
        <span
          className={cn(
            'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
            badge.bg,
            badge.text,
            badge.border,
          )}
        >
          {row.original.movementTypeLabel}
        </span>
      )
    },
  }),
  helper.accessor('referenceTypeLabel', {
    header: 'Referensi',
    cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground">{getValue()}</span>,
  }),
  helper.accessor('itemsSummary', {
    header: 'Rincian barang',
    enableSorting: false,
    cell: ({ getValue }) => (
      <span className="block max-w-xs truncate" title={getValue()}>
        {getValue()}
      </span>
    ),
  }),
  helper.accessor((row) => row.notes ?? '', {
    id: 'notes',
    header: 'Catatan',
    enableSorting: false,
    cell: ({ getValue }) => (
      <span className="block max-w-xs truncate text-muted-foreground" title={getValue() || '-'}>
        {getValue() || '-'}
      </span>
    ),
  }),
] as DataTableColumn<AuditRecord>[]
