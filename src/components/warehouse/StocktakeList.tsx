import { ClipboardList, Loader2, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { StocktakeSummary } from '@/lib/data/stocktake'
import { formatDate, STOCKTAKE_STATUS_LABEL } from './stocktakeFormat'

interface StocktakeListProps {
  rows: StocktakeSummary[]
  canManage: boolean
  postingId: string | null
  deletingId: string | null
  onAskPost: (stocktakeId: string) => void
  onAskDelete: (row: StocktakeSummary) => void
}

function StocktakeStatusBadge({ status }: { status: string }) {
  const label = STOCKTAKE_STATUS_LABEL[status] || status
  if (status === 'POSTED') return <Badge variant="good">{label}</Badge>
  return <Badge variant="neutral">{label}</Badge>
}

export function StocktakeList({
  rows,
  canManage,
  postingId,
  deletingId,
  onAskPost,
  onAskDelete,
}: StocktakeListProps) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardList />}
        title={canManage ? 'Belum ada stok opname.' : 'Belum ada stok opname yang diposting.'}
      />
    )
  }

  const busy = postingId !== null || deletingId !== null

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tanggal</TableHead>
            <TableHead>Lokasi</TableHead>
            <TableHead>Alasan</TableHead>
            <TableHead>Baris</TableHead>
            <TableHead>Status</TableHead>
            {canManage && <TableHead className="text-right">Aksi</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="num">{formatDate(row.countedOn)}</TableCell>
              <TableCell className="font-medium">{row.locationName}</TableCell>
              <TableCell className="max-w-[220px] truncate text-muted-foreground" title={row.reason}>
                {row.reason}
              </TableCell>
              <TableCell className="num">{row.lineCount} item</TableCell>
              <TableCell>
                <StocktakeStatusBadge status={row.status} />
              </TableCell>
              {canManage && (
                <TableCell className="text-right">
                  {row.status === 'DRAFT' && (
                    <div className="flex justify-end gap-1">
                      <Button size="sm" onClick={() => onAskPost(row.id)} disabled={busy}>
                        {postingId === row.id && <Loader2 className="animate-spin" />}
                        Posting
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive"
                        disabled={busy}
                        onClick={() => onAskDelete(row)}
                        aria-label={`Hapus draf stok opname ${row.locationName}`}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
