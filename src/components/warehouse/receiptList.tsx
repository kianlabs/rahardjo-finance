import { Loader2, PackageOpen } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { ReceiptSummary } from '@/lib/data/receipts'
import { formatDate } from './receiptFormat'

interface ReceiptListProps {
  receipts: ReceiptSummary[]
  postingId: string | null
  onAskPost: (receiptId: string) => void
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draf',
  POSTED: 'Diposting',
  VOID: 'Dibatalkan',
}

function ReceiptStatusBadge({ status }: { status: string }) {
  const label = STATUS_LABEL[status] || status
  if (status === 'POSTED') return <Badge variant="good">{label}</Badge>
  if (status === 'VOID') return <Badge variant="bad">{label}</Badge>
  return <Badge variant="neutral">{label}</Badge>
}

export function ReceiptList({ receipts, postingId, onAskPost }: ReceiptListProps) {
  if (receipts.length === 0) {
    return <EmptyState icon={<PackageOpen />} title="Belum ada penerimaan barang." />
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nomor</TableHead>
            <TableHead>Tanggal</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead>Rincian</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {receipts.map((receipt) => (
            <TableRow key={receipt.id}>
              <TableCell>
                <div className="font-medium">{receipt.receiptNumber}</div>
                {receipt.invoiceNumber && (
                  <div className="text-xs text-muted-foreground">Faktur {receipt.invoiceNumber}</div>
                )}
              </TableCell>
              <TableCell className="num">{formatDate(receipt.receivedDate)}</TableCell>
              <TableCell>{receipt.vendorName}</TableCell>
              <TableCell className="num">{receipt.lineCount} item</TableCell>
              <TableCell>
                <ReceiptStatusBadge status={receipt.status} />
              </TableCell>
              <TableCell className="text-right">
                {receipt.status === 'DRAFT' && (
                  <Button size="sm" onClick={() => onAskPost(receipt.id)} disabled={postingId !== null}>
                    {postingId === receipt.id && <Loader2 className="animate-spin" />}
                    Posting
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
