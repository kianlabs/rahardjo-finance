import { RefreshCw, ShieldCheck } from 'lucide-react'

import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { MOVEMENT_TYPE_LABELS } from '@/lib/audit/auditLog'
import { auditColumns } from './auditColumns'
import { ALL_MOVEMENT_TYPES, type useAuditTrail } from './useAuditTrail'

export function AuditLogCard({ audit }: { audit: ReturnType<typeof useAuditTrail> }) {
  const { records, isLoading, error, movementType, setMovementType, refresh } = audit

  const filter = (
    <Select value={movementType} onValueChange={setMovementType}>
      <SelectTrigger className="h-11 w-full sm:w-56 md:h-9" aria-label="Filter tipe mutasi">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_MOVEMENT_TYPES}>Semua tipe mutasi</SelectItem>
        {Object.entries(MOVEMENT_TYPE_LABELS).map(([type, label]) => (
          <SelectItem key={type} value={type}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit log &amp; jejak mutasi</CardTitle>
        <CardDescription>Setiap mutasi stok dan aktivitas inventaris tercatat berurutan dan tidak bisa diubah.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={refresh} disabled={isLoading} title="Muat ulang audit log">
            <RefreshCw className={isLoading ? 'animate-spin' : undefined} />
            Segarkan
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4">
        {error && <ErrorState title="Gagal memuat audit log" message={error} onRetry={refresh} />}
        {isLoading && records.length === 0 ? (
          <div className="grid gap-3" aria-busy="true" aria-label="Memuat data audit log">
            <Skeleton className="h-9 w-full sm:w-80" />
            <Skeleton className="h-72 w-full rounded-lg" />
          </div>
        ) : (
          <div className={isLoading ? 'pointer-events-none opacity-60 transition-opacity' : undefined} aria-busy={isLoading}>
          <DataTable
            columns={auditColumns}
            data={records}
            searchPlaceholder="Cari no. mutasi, item, referensi, atau catatan…"
            toolbar={filter}
            pageSize={15}
            emptyTitle="Belum ada catatan mutasi atau aktivitas audit tercatat."
            emptyDescription="Setiap mutasi stok, kalibrasi, penerimaan, dan opname akan tercatat di sini."
          />
          </div>
        )}
      </CardContent>
      {!isLoading && records.length > 0 && (
        <CardFooter className="gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-success-foreground" aria-hidden="true" />
          Ledger immutable aktif · {records.length} catatan dimuat
        </CardFooter>
      )}
    </Card>
  )
}
