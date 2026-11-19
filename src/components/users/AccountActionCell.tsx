import { KeyRound, UserCheck, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Account } from '@/lib/auth/accounts'

export interface AccountActions {
  currentUserId: string | null
  onResetPin: (account: Account) => void
  onToggleActive: (account: Account) => void
}

interface AccountActionCellProps {
  account: Account
  actions: AccountActions
}

export function AccountActionCell({ account, actions }: AccountActionCellProps) {
  const isSelf = account.id === actions.currentUserId
  const blockSelf = isSelf && account.isActive
  return (
    <div className="flex flex-nowrap justify-end gap-2">
      <Button variant="outline" size="sm" onClick={() => actions.onResetPin(account)}>
        <KeyRound />
        Reset PIN
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => actions.onToggleActive(account)}
        disabled={blockSelf}
        title={blockSelf ? 'Akun sendiri tidak bisa dinonaktifkan' : undefined}
      >
        {account.isActive ? <UserX /> : <UserCheck />}
        {account.isActive ? 'Nonaktifkan' : 'Aktifkan'}
      </Button>
    </div>
  )
}
