import { DataTable } from '@/components/data-table/DataTable'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ErrorState } from '@/components/ui/states'
import { formatAuditTimestamp } from '@/lib/audit/auditLog'
import type { BackupLogEntry } from '@/lib/backup/backupNow'

const helper = dataColumnHelper<BackupLogEntry>()

const columns = [
  helper.accessor('createdAt', {
    header: 'Waktu',
    cell: ({ getValue }) => <span className="whitespace-nowrap text-muted-foreground num">{formatAuditTimestamp(getValue())}</span>,
  }),
  helper.accessor((row) => (row.action === 'restore' ? 'Restore' : 'Backup'), {
    id: 'action',
    header: 'Aksi',
    cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
  }),
  helper.accessor('totalRecords', { header: 'Baris', meta: { align: 'right' } }),
  helper.accessor((row) => (row.status === 'success' ? 'Berhasil' : 'Gagal'), {
    id: 'status',
    header: 'Status',
    cell: ({ row }) =>
      row.original.status === 'success' ? <Badge variant="good">Berhasil</Badge> : <Badge variant="bad">Gagal</Badge>,
  }),
  helper.accessor((row) => row.filename ?? '', {
    id: 'filename',
    header: 'File',
    enableSorting: false,
    cell: ({ getValue }) => <span className="font-mono text-xs text-muted-foreground">{getValue() || '—'}</span>,
  }),
] as DataTableColumn<BackupLogEntry>[]

interface BackupHistoryCardProps {
  logs: BackupLogEntry[]
  error: string | null
  onRetry: () => void
}

export function BackupHistoryCard({ logs, error, onRetry }: BackupHistoryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Riwayat backup &amp; restore</CardTitle>
        <CardDescription>Setiap backup dan restore tercatat di sini.</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState title="Gagal memuat riwayat" message={error} onRetry={onRetry} />
        ) : (
          <DataTable
            columns={columns}
            data={logs}
            emptyTitle="Belum ada riwayat backup atau restore tercatat."
          />
        )}
      </CardContent>
    </Card>
  )
}
