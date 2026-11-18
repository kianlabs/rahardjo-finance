import { useMemo } from 'react'
import { UserPlus, UsersRound } from 'lucide-react'
import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { useAccountsQuery } from '@/queries/accounts'
import { errorMessage } from '@/queries/unwrap'
import { buildAccountColumns, type AccountActions } from './accountColumns'

interface AccountsCardProps {
  actions: AccountActions
  onCreate: () => void
}

function AccountsBody({ actions, onCreate }: AccountsCardProps) {
  const query = useAccountsQuery()
  const columns = useMemo(() => buildAccountColumns(actions), [actions])
  if (query.isPending) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Memuat daftar akun">
        <Skeleton className="h-9 w-full sm:w-80" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    )
  }
  if (query.isError) {
    return (
      <ErrorState
        title="Gagal memuat daftar akun"
        message={errorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (query.data.length === 0) {
    return (
      <EmptyState
        icon={<UsersRound />}
        title="Belum ada akun staf"
        description="Tambahkan akun agar barista dan tim keuangan bisa masuk."
        actionLabel="Tambah akun"
        onAction={onCreate}
      />
    )
  }
  return (
    <DataTable
      columns={columns}
      data={query.data}
      searchPlaceholder="Cari nama atau username…"
      pageSize={20}
      emptyTitle="Belum ada akun staf"
    />
  )
}

export function AccountsCard({ actions, onCreate }: AccountsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Akun staf</CardTitle>
        <CardDescription>Semua akun yang bisa masuk ke aplikasi, beserta peran dan statusnya.</CardDescription>
        <CardAction>
          <Button onClick={onCreate}>
            <UserPlus />
            Tambah akun
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <AccountsBody actions={actions} onCreate={onCreate} />
      </CardContent>
    </Card>
  )
}
