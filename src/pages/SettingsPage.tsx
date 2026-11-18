import { DatabaseBackup, History } from 'lucide-react'

import { AuditLogCard } from '@/components/settings/AuditLogCard'
import { BackupRestoreTab } from '@/components/settings/BackupRestoreTab'
import { useBackupRestore } from '@/components/settings/useBackup'
import { useAuditTrail } from '@/components/settings/useAuditTrail'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export function SettingsPage() {
  // State lives here so audit filters and an in-flight backup/restore survive tab switches.
  const audit = useAuditTrail()
  const backupRestore = useBackupRestore()

  return (
    <Tabs defaultValue="audit" className="gap-4 md:gap-6">
      <TabsList className="h-11 w-full justify-start overflow-x-auto sm:w-fit md:h-9">
        <TabsTrigger value="audit" className="px-3">
          <History />
          Audit log
        </TabsTrigger>
        <TabsTrigger value="backup" className="px-3">
          <DatabaseBackup />
          Backup &amp; restore
        </TabsTrigger>
      </TabsList>
      <TabsContent value="audit">
        <AuditLogCard audit={audit} />
      </TabsContent>
      <TabsContent value="backup">
        <BackupRestoreTab state={backupRestore} />
      </TabsContent>
    </Tabs>
  )
}
