import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Loader2, PackagePlus } from 'lucide-react'

import {
  fetchReceiptFormOptions,
  listRecentReceipts,
  postGoodsReceipt,
} from '../../lib/data/receipts'
import type { ReceiptFormOptions, ReceiptSummary } from '../../lib/data/receipts'
import { ReceiptForm } from './receiptForm'
import { ReceiptList } from './receiptList'

interface ReceiptPanelProps {
  onPosted?: () => void
}

export function ReceiptPanel({ onPosted }: ReceiptPanelProps) {
  const [receipts, setReceipts] = useState<ReceiptSummary[]>([])
  const [options, setOptions] = useState<ReceiptFormOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [postingId, setPostingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => {
    setLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      const [listResult, optionsResult] = await Promise.all([listRecentReceipts(), fetchReceiptFormOptions()])
      if (cancelled) return

      if (!listResult.error) setReceipts(listResult.data || [])
      if (optionsResult.error) setOptions(null)
      else setOptions(optionsResult.data)
      setError(listResult.error || optionsResult.error)
      setLoading(false)
    }

    void loadData()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function handlePost(receiptId: string) {
    setError(null)
    setSuccess(null)
    setPostingId(receiptId)
    const result = await postGoodsReceipt(receiptId)
    setPostingId(null)
    setConfirmId(null)
    if (!result.success) {
      setError(result.error || 'Gagal memposting penerimaan barang.')
      return
    }
    const posted = receipts.find((receipt) => receipt.id === receiptId)
    const label = posted?.receiptNumber ? `Penerimaan ${posted.receiptNumber}` : 'Penerimaan'
    setSuccess(`${label} berhasil diposting.`)
    reload()
    onPosted?.()
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-coffee-950">Penerimaan barang</h2>
          <p className="text-[11px] text-coffee-600">Supplier ke Gudang Utama. Dokumen yang sudah diposting tidak diubah dari halaman ini.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null)
            setFormOpen(true)
          }}
          disabled={!options}
          className="flex items-center gap-1.5 px-3 py-2 bg-coffee-950 hover:bg-coffee-900 text-cream-50 rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
        >
          <PackagePlus className="w-3.5 h-3.5" />
          <span>Catat penerimaan</span>
        </button>
      </div>

      {success && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{success}</div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={reload} className="font-semibold text-red-700 cursor-pointer">
            Coba lagi
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-6 rounded-xl border border-neutral-200 bg-white text-center">
          <Loader2 className="w-5 h-5 mx-auto animate-spin text-coffee-800" />
        </div>
      ) : (
        <ReceiptList
          receipts={receipts}
          postingId={postingId}
          confirmId={confirmId}
          onAskPost={setConfirmId}
          onCancelPost={() => setConfirmId(null)}
          onConfirmPost={(receiptId) => void handlePost(receiptId)}
        />
      )}

      {formOpen && options && (
        <ReceiptForm
          options={options}
          onClose={() => setFormOpen(false)}
          onCreated={(message) => {
            setFormOpen(false)
            setSuccess(message)
            reload()
          }}
        />
      )}
    </section>
  )
}
