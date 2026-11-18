import { useCallback, useEffect, useState } from 'react'
import { PackagePlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { fetchReceiptFormOptions, listRecentReceipts, postGoodsReceipt } from '@/lib/data/receipts'
import type { ReceiptFormOptions, ReceiptSummary } from '@/lib/data/receipts'
import { ReceiptForm } from './receiptForm'
import { ReceiptList } from './receiptList'
import { PostConfirmDialog } from './receiptPostDialog'

interface ReceiptPanelProps {
  showCosts?: boolean
  onPosted?: () => void
}

export function ReceiptPanel({ showCosts = false, onPosted }: ReceiptPanelProps) {
  const [receipts, setReceipts] = useState<ReceiptSummary[]>([])
  const [options, setOptions] = useState<ReceiptFormOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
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
    toast.success(`${label} berhasil diposting.`)
    reload()
    onPosted?.()
  }

  const confirmReceipt = receipts.find((receipt) => receipt.id === confirmId)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Penerimaan barang</CardTitle>
        <CardDescription>
          Supplier ke Gudang Utama. Dokumen yang sudah diposting tidak diubah dari halaman ini.
        </CardDescription>
        <CardAction>
          <Button
            onClick={() => {
              setError(null)
              setFormOpen(true)
            }}
            disabled={!options}
          >
            <PackagePlus />
            Catat penerimaan
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4">
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? (
          <Skeleton className="h-48 rounded-lg" />
        ) : (
          <ReceiptList receipts={receipts} postingId={postingId} onAskPost={setConfirmId} />
        )}
      </CardContent>

      <PostConfirmDialog
        open={confirmId !== null}
        title={`Posting ${confirmReceipt?.receiptNumber || 'penerimaan'}?`}
        description="Stok Gudang Utama bertambah sesuai rincian barang. Dokumen yang sudah diposting tidak bisa diubah atau dibatalkan dari halaman ini."
        isPosting={postingId !== null}
        onCancel={() => setConfirmId(null)}
        onConfirm={() => {
          if (confirmId) void handlePost(confirmId)
        }}
      />

      {options && (
        <ReceiptForm
          open={formOpen}
          options={options}
          showCosts={showCosts}
          onClose={() => setFormOpen(false)}
          onCreated={(message) => {
            setFormOpen(false)
            toast.success(message)
            reload()
          }}
        />
      )}
    </Card>
  )
}
