import { useMemo, useState } from 'react'
import type { AccountActions } from '@/components/users/accountColumns'
import { AccountsCard } from '@/components/users/AccountsCard'
import { AccountsNote } from '@/components/users/AccountsNote'
import { CreateAccountDialog } from '@/components/users/CreateAccountDialog'
import { ResetPinDialog } from '@/components/users/ResetPinDialog'
import { SetActiveDialog } from '@/components/users/SetActiveDialog'
import type { Account } from '@/lib/auth/accounts'
import { useAuth } from '@/lib/auth/useAuth'

type DialogState =
  | { kind: 'create' }
  | { kind: 'reset'; account: Account }
  | { kind: 'active'; account: Account }
  | null

export function UsersPage() {
  const { profile } = useAuth()
  const [dialog, setDialog] = useState<DialogState>(null)
  const currentUserId = profile?.id ?? null

  const actions = useMemo<AccountActions>(
    () => ({
      currentUserId,
      onResetPin: (account) => setDialog({ kind: 'reset', account }),
      onToggleActive: (account) => setDialog({ kind: 'active', account }),
    }),
    [currentUserId],
  )
  const close = () => setDialog(null)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <AccountsCard actions={actions} onCreate={() => setDialog({ kind: 'create' })} />
      <AccountsNote />
      <CreateAccountDialog open={dialog?.kind === 'create'} onClose={close} />
      <ResetPinDialog account={dialog?.kind === 'reset' ? dialog.account : null} onClose={close} />
      <SetActiveDialog account={dialog?.kind === 'active' ? dialog.account : null} onClose={close} />
    </div>
  )
}
