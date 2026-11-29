import { MoreHorizontal, Trash2, Wallet } from 'lucide-react'

import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { PurchaseRow } from '@/lib/finance/api'
import { purchaseStatusSchema } from '@/lib/finance/schema'
import { formatDateIndonesian } from '@/lib/monthly/dateUtils'
import { Rupiah } from './formParts'
import { PURCHASE_STATUS } from './purchaseStatus'

const helper = dataColumnHelper<PurchaseRow>()

interface PurchaseColumnActions {
  onStatusChange: (purchaseId: string, status: string) => void
  onOpenPayment: (purchase: PurchaseRow) => void
  onDelete: (purchase: PurchaseRow) => void
}

function itemsSummary(purchase: PurchaseRow): string {
  const names = purchase.lines.map((line) => line.itemName)
  if (names.length <= 2) return names.join(', ') || 'Tanpa baris'
  return `${names.slice(0, 2).join(', ')} +${names.length - 2} lainnya`
}

export function buildPurchaseColumns({
  onStatusChange,
  onOpenPayment,
  onDelete,
}: PurchaseColumnActions): DataTableColumn<PurchaseRow>[] {
  return [
    helper.accessor('purchasedOn', {
      header: 'Tanggal',
      cell: ({ row }) => <span className="whitespace-nowrap num">{formatDateIndonesian(row.original.purchasedOn)}</span>,
    }),
    helper.accessor('vendorName', {
      header: 'Vendor',
      cell: ({ row }) => (
        <div className="grid min-w-40">
          <span className="font-medium">{row.original.vendorName}</span>
          <span className="text-xs text-muted-foreground">{itemsSummary(row.original)}</span>
        </div>
      ),
    }),
    helper.accessor('lineTotal', { header: 'Total', meta: { align: 'right' }, cell: ({ row }) => <Rupiah value={row.original.lineTotal} /> }),
    helper.accessor('paidTotal', { header: 'Terbayar', meta: { align: 'right' }, cell: ({ row }) => <Rupiah value={row.original.paidTotal} /> }),
    helper.accessor('outstanding', {
      header: 'Sisa',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <div className="grid justify-items-end gap-1">
          <Rupiah value={row.original.outstanding} className={row.original.outstanding > 0 ? 'font-medium' : undefined} />
          {row.original.overpaid > 0 && (
            <Badge variant="warn">
              Lebih bayar <Rupiah value={row.original.overpaid} />
            </Badge>
          )}
        </div>
      ),
    }),
    helper.accessor('status', {
      header: 'Status',
      cell: ({ row }) => {
        const status = PURCHASE_STATUS[row.original.status]
        return <Badge variant={status.variant}>{status.label}</Badge>
      },
    }),
    helper.display({
      id: 'actions',
      header: () => <span className="sr-only">Aksi</span>,
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button variant="outline" size="sm" onClick={() => onOpenPayment(row.original)}>
            <Wallet />
            Bayar
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Ubah status pembelian ${row.original.vendorName}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Ubah status</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={row.original.status}
                onValueChange={(value) => value !== row.original.status && onStatusChange(row.original.id, value)}
              >
                {purchaseStatusSchema.options.map((status) => (
                  <DropdownMenuRadioItem key={status} value={status}>
                    {PURCHASE_STATUS[status].label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:text-destructive"
            onClick={() => onDelete(row.original)}
            aria-label={`Hapus pembelian ${row.original.vendorName}`}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    }),
  ] as DataTableColumn<PurchaseRow>[]
}
