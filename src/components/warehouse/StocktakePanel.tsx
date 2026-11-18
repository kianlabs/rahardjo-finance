import { useCallback, useEffect, useState } from 'react'
import { ClipboardList } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { fetchStocktakeFormOptions, listStocktakes, postStocktake } from '@/lib/data/stocktake'
import type { StocktakeFormOptions, StocktakeSummary } from '@/lib/data/stocktake'
import { PostConfirmDialog } from './receiptPostDialog'
import { StocktakeForm } from './StocktakeForm'
import { StocktakeList } from './StocktakeList'
import { formatDate } from './stocktakeFormat'

interface StocktakePanelProps {
  showCosts?: boolean
  onPosted?: () => void
}

export function StocktakePanel({ showCosts = false, onPosted }: StocktakePanelProps) {
  const canManage = true
  void showCosts
  const [rows, setRows] = useState<StocktakeSummary[]>([])
  const [options, setOptions] = useState<StocktakeFormOptions | null>(null)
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
      const listResult = await listStocktakes(!canManage)
      if (cancelled) return
      if (!listResult.error) setRows(listResult.data || [])
      setError(listResult.error)
      setLoading(false)
    }
    void loadData()
    return () => {
      cancelled = true
    }
  }, [canManage, reloadKey])

  async function openForm() {
    setError(null)
    setFormOpen(true)
    if (options) return
    const result = await fetchStocktakeFormOptions()
    if (result.error || !result.data) {
      setOptions(null)
      setFormOpen(false)
      setError(result.error || 'Gagal memuat form stok opname.')
      return
    }
    setOptions(result.data)
  }

  async function handlePost(stocktakeId: string) {
    setError(null)
    setPostingId(stocktakeId)
    const result = await postStocktake(stocktakeId)
    setPostingId(null)
    setConfirmId(null)
    if (!result.success) {
      setError(result.error || 'Gagal memposting stok opname.')
      return
    }
    toast.success('Stok opname berhasil diposting. Selisih tercatat sebagai mutasi.')
    reload()
    onPosted?.()
  }

  const confirmRow = rows.find((row) => row.id === confirmId)
  const confirmLabel = confirmRow ? ` ${confirmRow.locationName} (${formatDate(confirmRow.countedOn)})` : ''

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stok opname</CardTitle>
        <CardDescription>
          {canManage
            ? 'Hitung fisik di satu lokasi. Selisih diposting sebagai mutasi.'
            : 'Daftar stok opname yang sudah diposting. Pencatatan dilakukan admin.'}
        </CardDescription>
        {canManage && (
          <CardAction>
            <Button onClick={() => void openForm()}>
              <ClipboardList />
              Catat stok opname
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? (
          <Skeleton className="h-48 rounded-lg" />
        ) : (
          <StocktakeList rows={rows} canManage={canManage} postingId={postingId} onAskPost={setConfirmId} />
        )}
      </CardContent>

      {canManage && (
        <>
          <PostConfirmDialog
            open={confirmId !== null}
            title={`Posting stok opname${confirmLabel}?`}
            description="Hasil hitung menjadi stok sistem dan selisihnya dicatat sebagai mutasi. Stok opname yang sudah diposting tidak bisa diubah dari halaman ini."
            isPosting={postingId !== null}
            onCancel={() => setConfirmId(null)}
            onConfirm={() => {
              if (confirmId) void handlePost(confirmId)
            }}
          />
          <StocktakeForm
            open={formOpen}
            options={options}
            onClose={() => setFormOpen(false)}
            onCreated={(message) => {
              setFormOpen(false)
              toast.success(message)
              reload()
            }}
          />
        </>
      )}
    </Card>
  )
}
