import { AlertCircle, CheckCircle2, FileJson } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatAuditTimestamp } from '@/lib/audit/auditLog'
import { RestoreConfirmDialog } from './RestoreConfirmDialog'
import { TableCountChips } from './TableCountChips'
import type { useRestore } from './useRestore'

type RestoreState = ReturnType<typeof useRestore>

export function RestoreCard({ restore }: { restore: RestoreState }) {
  const { fileName, preview, confirmed, setConfirmed, isRestoring, summary, error, selectFile, restoreNow } = restore

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pulihkan data dari backup</CardTitle>
        <CardDescription>
          Restore mengganti semua data saat ini dengan isi file backup (versi 1.0). Buat backup dulu sebelum restore,
          dan pastikan file berasal dari sistem ini.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2 sm:max-w-sm">
          <Label htmlFor="restore-file">File backup (.json)</Label>
          <Input
            id="restore-file"
            type="file"
            accept=".json,application/json"
            onChange={selectFile}
            disabled={isRestoring}
            className="text-base md:text-sm"
          />
        </div>

        {preview && (
          <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
            <div className="flex items-start gap-3">
              <FileJson className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="grid gap-0.5">
                <p className="font-medium">File siap dipulihkan: {fileName}</p>
                <p className="text-muted-foreground">
                  Dibuat {formatAuditTimestamp(preview.timestamp)} · Total{' '}
                  <span className="num">{preview.totalRecords}</span> baris data
                </p>
              </div>
            </div>
            <TableCountChips counts={preview.tableCounts} hideEmpty />
            <div className="flex items-start gap-2">
              <Checkbox
                id="restore-confirm"
                checked={confirmed}
                onCheckedChange={(checked) => setConfirmed(checked === true)}
                className="mt-0.5"
              />
              <Label htmlFor="restore-confirm" className="leading-snug font-normal">
                <span>
                  Saya mengerti: restore akan <strong>menghapus semua data saat ini</strong> dan menggantinya dengan isi
                  file ini.
                </span>
              </Label>
            </div>
            <RestoreConfirmDialog
              fileName={fileName}
              preview={preview}
              disabled={!confirmed}
              isRestoring={isRestoring}
              onConfirm={() => void restoreNow()}
            />
          </div>
        )}

        {summary && (
          <Alert className="border-success-border bg-success-soft text-success-foreground">
            <CheckCircle2 />
            <AlertTitle>Restore berhasil: {summary.totalRestored} baris dipulihkan.</AlertTitle>
            {summary.totalSkipped > 0 && (
              <AlertDescription className="text-success-foreground">
                {summary.totalSkipped} baris dilewati (merujuk pengguna yang sudah tidak ada).
              </AlertDescription>
            )}
          </Alert>
        )}

        {error && (
          <Alert variant="destructive" className="border-danger-border bg-danger-soft text-danger-foreground">
            <AlertCircle />
            <AlertTitle>Gagal memulihkan data</AlertTitle>
            <AlertDescription className="text-danger-foreground">{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
