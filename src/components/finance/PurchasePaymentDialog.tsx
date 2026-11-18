import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { PurchaseRow } from '@/lib/finance/api'
import { formatQuantity } from '@/lib/finance/money'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'
import { Rupiah } from './formParts'
import { PurchasePaymentForm } from './PurchasePaymentForm'
import { PURCHASE_STATUS } from './purchaseStatus'

interface PurchasePaymentDialogProps {
  purchase: PurchaseRow | null
  onOpenChange: (open: boolean) => void
  onPaid: () => void
}

function SettlementRow({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <Rupiah value={value} className={tone} />
    </div>
  )
}

export function PurchasePaymentDialog({ purchase, onOpenChange, onPaid }: PurchasePaymentDialogProps) {
  return (
    <Dialog open={purchase !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {purchase && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                {purchase.vendorName}
                <Badge variant={PURCHASE_STATUS[purchase.status].variant}>{PURCHASE_STATUS[purchase.status].label}</Badge>
              </DialogTitle>
              <DialogDescription>
                {formatDateIndonesian(purchase.purchasedOn)} · Sisa tagihan nol jika pembayaran melebihi total; lebih bayar dicatat terpisah.
              </DialogDescription>
            </DialogHeader>
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Jumlah</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchase.lines.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>{line.itemName}</TableCell>
                      <TableCell className="text-right num">{formatQuantity(line.quantity)}</TableCell>
                      <TableCell className="text-right"><Rupiah value={line.lineTotal} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="grid gap-1.5 text-sm">
              <SettlementRow label="Total" value={purchase.lineTotal} tone="font-medium" />
              <SettlementRow label="Terbayar" value={purchase.paidTotal} />
              <SettlementRow label="Sisa" value={purchase.outstanding} tone="font-semibold" />
              {purchase.overpaid > 0 && (
                <SettlementRow label="Lebih bayar" value={purchase.overpaid} tone="font-medium text-warning-foreground" />
              )}
            </div>
            <Separator />
            <PurchasePaymentForm key={purchase.id} purchaseId={purchase.id} onPaid={onPaid} />
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
