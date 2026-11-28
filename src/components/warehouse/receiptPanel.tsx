import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PackagePlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { postGoodsReceipt } from '@/lib/data/receipts'
import type { ReceiptSummary } from '@/lib/data/receipts'
import { errorMessage } from '@/queries/unwrap'
import { useReceiptOptionsQuery, useReceiptsQuery, warehouseKeys } from '@/queries/warehouse'
import { ReceiptForm } from './receiptForm'
import { ReceiptList } from './receiptList'
import { PostConfirmDialog } from './receiptPostDialog'

const EMPTY_RECEIPTS: ReceiptSummary[] = []

interface ReceiptPanelProps {
  showCosts?: boolean
  onPosted?: () => void
}

export function ReceiptPanel({ showCosts = false, onPosted }: ReceiptPanelProps) {
  const queryClient = useQueryClient()
  const receiptsQuery = useReceiptsQuery()
  const optionsQuery = useReceiptOptionsQuery()
  const [actionError, setActionError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [postingId, setPostingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const receipts = receiptsQuery.data ?? EMPTY_RECEIPTS
  const options = optionsQuery.data ?? null
  const loading = receiptsQuery.isPending || optionsQuery.isPending
  const queryFailure = receiptsQuery.error ?? optionsQuery.error
  const error = actionError ?? (queryFailure ? errorMessage(queryFailure) : null)

  function reload() {
    setActionError(null)
    void receiptsQuery.refetch()
    void optionsQuery.refetch()
  }

  async function handlePost(receiptId: string) {
    setActionError(null)
    setPostingId(receiptId)
    const result = await postGoodsReceipt(receiptId)
    setPostingId(null)
    setConfirmId(null)
    if (!result.success) {
      setActionError(result.error || 'Gagal memposting penerimaan barang.')
      return
    }
    const posted = receipts.find((receipt) => receipt.id === receiptId)
    const label = posted?.receiptNumber ? `Penerimaan ${posted.receiptNumber}` : 'Penerimaan'
    toast.success(`${label} berhasil diposting.`)
    void queryClient.invalidateQueries({ queryKey: warehouseKeys.receipts() })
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
              setActionError(null)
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
            void queryClient.invalidateQueries({ queryKey: warehouseKeys.receipts() })
          }}
        />
      )}
    </Card>
  )
}
