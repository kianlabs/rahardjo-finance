import { BackupHistoryCard } from './BackupHistoryCard'
import { BackupNowCard } from './BackupNowCard'
import { RestoreCard } from './RestoreCard'
import type { useBackupRestore } from './useBackup'

export function BackupRestoreTab({ state }: { state: ReturnType<typeof useBackupRestore> }) {
  const { logs, reloadLogs, backup, restore } = state

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6">
      <BackupNowCard
        isBackingUp={backup.isBackingUp}
        result={backup.result}
        error={backup.error}
        onBackup={() => void backup.backupNow()}
      />
      <RestoreCard restore={restore} />
      <BackupHistoryCard logs={logs.logs} error={logs.error} onRetry={reloadLogs} />
    </div>
  )
}
