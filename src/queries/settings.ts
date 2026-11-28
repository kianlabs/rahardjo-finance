import { useQuery } from '@tanstack/react-query'

import { listAuditTrail } from '@/lib/audit/auditService'
import { listBackupLogs } from '@/lib/backup/backupService'
import { unwrap } from './unwrap'

export const ALL_MOVEMENT_TYPES = 'ALL'

export const settingsKeys = {
  all: ['settings'] as const,
  auditTrail: (movementType: string) => ['settings', 'audit-trail', movementType] as const,
  backupLogs: () => ['settings', 'backup-logs'] as const,
}

export function useAuditTrailQuery(movementType: string) {
  return useQuery({
    queryKey: settingsKeys.auditTrail(movementType),
    queryFn: () =>
      unwrap(
        listAuditTrail({
          limit: 100,
          movementType: movementType !== ALL_MOVEMENT_TYPES ? movementType : undefined,
        }),
        'Terjadi kesalahan saat memuat audit log.',
      ),
  })
}

export function useBackupLogsQuery() {
  return useQuery({
    queryKey: settingsKeys.backupLogs(),
    queryFn: () => listBackupLogs(),
  })
}
