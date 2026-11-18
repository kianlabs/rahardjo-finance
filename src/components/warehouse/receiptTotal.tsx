import { formatRupiah } from '@/lib/finance/money'
import { receiptTotal, type ReceiptLineDraft } from './receiptFormat'

interface ReceiptTotalProps {
  lines: ReceiptLineDraft[]
}

export function ReceiptTotal({ lines }: ReceiptTotalProps) {
  const total = receiptTotal(lines)
  return (
    <div className="grid gap-1 border-t px-4 py-3">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>Total penerimaan</span>
        <span className="num">{total === null ? '—' : formatRupiah(total)}</span>
      </div>
      <p className="text-xs text-muted-foreground">
        Harga dipakai untuk menghitung HPP (weighted average). Harga satuan wajib diisi. Isi 0 hanya jika barang gratis.
      </p>
    </div>
  )
}
