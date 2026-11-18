import type { ReceiptSummary } from '../../lib/data/receipts'

interface ReceiptListProps {
  receipts: ReceiptSummary[]
  postingId: string | null
  confirmId: string | null
  onAskPost: (receiptId: string) => void
  onCancelPost: () => void
  onConfirmPost: (receiptId: string) => void
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draf',
  POSTED: 'Diposting',
  VOID: 'Dibatalkan',
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

function statusClass(status: string): string {
  if (status === 'POSTED') return 'bg-emerald-50 text-emerald-800 border-emerald-200'
  if (status === 'VOID') return 'bg-red-50 text-red-700 border-red-200'
  return 'bg-white text-coffee-800 border-neutral-200'
}

export function ReceiptList({
  receipts,
  postingId,
  confirmId,
  onAskPost,
  onCancelPost,
  onConfirmPost,
}: ReceiptListProps) {
  if (receipts.length === 0) {
    return (
      <p className="text-xs text-coffee-600 px-1">Belum ada penerimaan barang.</p>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-2xs">
      <table className="w-full text-xs text-left">
        <thead className="bg-white text-coffee-600">
          <tr>
            <th className="px-3 py-2 font-semibold">Nomor</th>
            <th className="px-3 py-2 font-semibold">Tanggal</th>
            <th className="px-3 py-2 font-semibold">Vendor</th>
            <th className="px-3 py-2 font-semibold">Rincian</th>
            <th className="px-3 py-2 font-semibold">Status</th>
            <th className="px-3 py-2 font-semibold text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {receipts.map((receipt) => {
            const isPosting = postingId === receipt.id
            const isConfirming = confirmId === receipt.id
            return (
              <tr key={receipt.id} className="border-t border-neutral-200">
                <td className="px-3 py-2 font-medium text-coffee-950">
                  <div>{receipt.receiptNumber}</div>
                  {receipt.invoiceNumber && (
                    <div className="text-[10px] text-coffee-500">Faktur {receipt.invoiceNumber}</div>
                  )}
                </td>
                <td className="px-3 py-2 text-coffee-800">{formatDate(receipt.receivedDate)}</td>
                <td className="px-3 py-2 text-coffee-800">{receipt.vendorName}</td>
                <td className="px-3 py-2 text-coffee-800">{receipt.lineCount} item</td>
                <td className="px-3 py-2">
                  <span className={`inline-flex px-2 py-0.5 rounded-full border font-semibold ${statusClass(receipt.status)}`}>
                    {STATUS_LABEL[receipt.status] || receipt.status}
                  </span>
                </td>
                <td className="px-3 py-2 text-right">
                  {receipt.status === 'DRAFT' && !isConfirming && (
                    <button
                      type="button"
                      onClick={() => onAskPost(receipt.id)}
                      disabled={postingId !== null}
                      className="px-2.5 py-1 rounded-lg bg-coffee-950 text-cream-50 font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Posting
                    </button>
                  )}
                  {receipt.status === 'DRAFT' && isConfirming && (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onConfirmPost(receipt.id)}
                        disabled={isPosting}
                        className="px-2.5 py-1 rounded-lg bg-coffee-950 text-cream-50 font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {isPosting ? 'Memposting...' : 'Ya, posting'}
                      </button>
                      <button
                        type="button"
                        onClick={onCancelPost}
                        disabled={isPosting}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 text-coffee-700 font-semibold cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
