import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Badge } from '@/components/ui/badge'
import type { Account } from '@/lib/auth/accounts'
import { AccountActionCell, type AccountActions } from './AccountActionCell'
import { formatLastSignIn, ROLE_LABELS } from './accountFormat'

export type { AccountActions }

const helper = dataColumnHelper<Account>()

export function buildAccountColumns(actions: AccountActions): DataTableColumn<Account>[] {
  return [
    helper.accessor((row) => `${row.fullName} @${row.username}`, {
      id: 'name',
      header: 'Nama',
      cell: ({ row }) => (
        <div className="grid min-w-40">
          <span className="font-medium">{row.original.fullName}</span>
          <span className="text-xs text-muted-foreground">@{row.original.username}</span>
        </div>
      ),
    }),
    helper.accessor('role', {
      header: 'Peran',
      enableGlobalFilter: false,
      cell: ({ getValue }) => (
        <Badge variant={getValue() === 'ADMIN' ? 'info' : 'neutral'}>{ROLE_LABELS[getValue()]}</Badge>
      ),
    }),
    helper.accessor('isActive', {
      header: 'Status',
      enableGlobalFilter: false,
      cell: ({ getValue }) =>
        getValue() ? <Badge variant="good">Aktif</Badge> : <Badge variant="neutral">Nonaktif</Badge>,
    }),
    helper.accessor('lastSignInAt', {
      header: 'Login terakhir',
      enableGlobalFilter: false,
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-muted-foreground">{formatLastSignIn(getValue())}</span>
      ),
    }),
    helper.display({
      id: 'actions',
      header: () => <span className="sr-only">Aksi</span>,
      meta: { align: 'right' },
      cell: ({ row }) => <AccountActionCell account={row.original} actions={actions} />,
    }),
  ] as DataTableColumn<Account>[]
}
