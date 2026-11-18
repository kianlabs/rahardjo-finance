import { AlertCircle, CheckCircle2, DatabaseBackup, Loader2 } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { BackupResult } from '@/lib/backup/backupNow'
import { TableCountChips } from './TableCountChips'

interface BackupNowCardProps {
  isBackingUp: boolean
  result: BackupResult | null
  error: string | null
  onBackup: () => void
}

export function BackupNowCard({ isBackingUp, result, error, onBackup }: BackupNowCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Backup sekarang</CardTitle>
        <CardDescription>
          Unduh arsip lengkap database dalam format JSON v1.0 untuk pemulihan darurat dan arsip offline. Mencakup
          seluruh data bisnis (master, operasional, keuangan, dan pengaturan, 27 tabel), termasuk biaya perolehan yang
          disembunyikan dari Barista.
        </CardDescription>
        <CardAction>
          <Button onClick={onBackup} disabled={isBackingUp}>
            {isBackingUp ? <Loader2 className="animate-spin" /> : <DatabaseBackup />}
            {isBackingUp ? 'Sedang mencadangkan…' : 'Cadangkan data sekarang'}
          </Button>
        </CardAction>
      </CardHeader>
      {(result || error) && (
        <CardContent className="grid gap-3">
          {result && (
            <Alert className="border-success-border bg-success-soft text-success-foreground">
              <CheckCircle2 />
              <AlertTitle>Cadangan data berhasil dibuat dan diunduh</AlertTitle>
              <AlertDescription className="text-success-foreground">
                <p>
                  Berkas <code className="font-mono font-semibold">{result.filename}</code> telah tersimpan otomatis di
                  perangkat Anda. Total <span className="num font-semibold">{result.totalRecords}</span> baris data.
                </p>
                <TableCountChips counts={result.tableCounts} />
              </AlertDescription>
            </Alert>
          )}
          {error && (
            <Alert variant="destructive" className="border-danger-border bg-danger-soft text-danger-foreground">
              <AlertCircle />
              <AlertTitle>Gagal memproses cadangan data</AlertTitle>
              <AlertDescription className="text-danger-foreground">{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      )}
    </Card>
  )
}
