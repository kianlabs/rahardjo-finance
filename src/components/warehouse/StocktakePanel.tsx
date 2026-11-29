import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClipboardList } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog'
import { FeatureGuide } from '@/components/common/FeatureGuide'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { deleteStocktake, postStocktake } from '@/lib/data/stocktake'
import type { StocktakeSummary } from '@/lib/data/stocktake'
import { errorMessage } from '@/queries/unwrap'
import { useStocktakeOptionsQuery, useStocktakesQuery, warehouseKeys } from '@/queries/warehouse'
import { PostConfirmDialog } from './receiptPostDialog'
import { StocktakeForm } from './StocktakeForm'
import { StocktakeList } from './StocktakeList'
import { formatDate } from './stocktakeFormat'

const EMPTY_ROWS: StocktakeSummary[] = []

interface StocktakePanelProps {
  showCosts?: boolean
  onPosted?: () => void
}

export function StocktakePanel({ showCosts = false, onPosted }: StocktakePanelProps) {
  const canManage = true
  void showCosts
  const queryClient = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [postingId, setPostingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [deletingTarget, setDeletingTarget] = useState<StocktakeSummary | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const stocktakesQuery = useStocktakesQuery(!canManage)
  const optionsQuery = useStocktakeOptionsQuery(formOpen)

  const rows = stocktakesQuery.data ?? EMPTY_ROWS
  const options = optionsQuery.data ?? null
  const loading = stocktakesQuery.isPending
  const queryFailure = stocktakesQuery.error ?? (formOpen ? optionsQuery.error : null)
  const error = actionError ?? (queryFailure ? errorMessage(queryFailure) : null)
  const sheetOpen = formOpen && (!optionsQuery.isError || optionsQuery.isFetching)

  function reload() {
    setActionError(null)
    void stocktakesQuery.refetch()
    if (formOpen && optionsQuery.isError) {
      void optionsQuery.refetch()
    }
  }

  function openForm() {
    setActionError(null)
    setFormOpen(true)
    if (optionsQuery.isError) {
      void optionsQuery.refetch()
    }
  }

  async function handlePost(stocktakeId: string) {
    setActionError(null)
    setPostingId(stocktakeId)
    const result = await postStocktake(stocktakeId)
    setPostingId(null)
    setConfirmId(null)
    if (!result.success) {
      setActionError(result.error || 'Gagal memposting stok opname.')
      return
    }
    toast.success('Stok opname berhasil diposting. Selisih tercatat sebagai mutasi.')
    void queryClient.invalidateQueries({ queryKey: warehouseKeys.stocktakes() })
    onPosted?.()
  }

  async function handleDelete() {
    if (!deletingTarget) return
    setActionError(null)
    setDeletingId(deletingTarget.id)
    const result = await deleteStocktake(deletingTarget.id)
    setDeletingId(null)
    setDeletingTarget(null)
    if (!result.success) {
      setActionError(result.error || 'Gagal menghapus draf stok opname.')
      return
    }
    toast.success(`Draf stok opname ${deletingTarget.locationName} dihapus.`)
    void queryClient.invalidateQueries({ queryKey: warehouseKeys.stocktakes() })
  }

  const confirmRow = rows.find((row) => row.id === confirmId)
  const confirmLabel = confirmRow ? ` ${confirmRow.locationName} (${formatDate(confirmRow.countedOn)})` : ''

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stok opname</CardTitle>
        <CardDescription>
          {canManage
            ? 'Hitung fisik di satu lokasi. Draf dapat dihapus sebelum diposting; selisih diposting sebagai mutasi.'
            : 'Daftar stok opname yang sudah diposting. Pencatatan dilakukan admin.'}
        </CardDescription>
        {canManage && (
          <CardAction>
            <Button onClick={openForm}>
              <ClipboardList />
              Catat stok opname
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        <FeatureGuide
          title="Cara pakai Stock Opname"
          summary="Hitung fisik barang di Gudang/Bar lalu samakan stok sistem dengan kondisi nyata."
          steps={[
            'Klik "Catat stok opname", pilih tanggal, lokasi (Gudang Utama atau Bar), dan isi alasan (misal: Opname rutin akhir bulan).',
            'Masukkan jumlah fisik hasil hitungan nyata pada barang yang dicek — sistem otomatis menghitung selisih (Fisik − Sistem).',
            'Simpan sebagai Draf terlebih dahulu untuk memeriksa ulang angka (draf masih bisa dihapus bila salah input).',
            'Klik "Posting" jika angka sudah yakin benar. Stok sistem otomatis disesuaikan ke angka fisik dan selisihnya tercatat sebagai mutasi.',
          ]}
          tip="Dokumen Stock Opname yang sudah di-Posting tidak dapat diubah lagi agar riwayat penyesuaian stok tetap akurat."
        />
        {error && <ErrorState message={error} onRetry={reload} />}
        {loading ? (
          <Skeleton className="h-48 rounded-lg" />
        ) : (
          <StocktakeList
            rows={rows}
            canManage={canManage}
            postingId={postingId}
            deletingId={deletingId}
            onAskPost={setConfirmId}
            onAskDelete={setDeletingTarget}
          />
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
          <ConfirmDeleteDialog
            open={deletingTarget !== null}
            title={`Hapus draf stok opname ${deletingTarget?.locationName ?? ''}?`}
            description="Draf stok opname beserta seluruh rincian hitungnya akan dihapus permanen."
            busy={deletingId !== null}
            onCancel={() => setDeletingTarget(null)}
            onConfirm={() => void handleDelete()}
          />
          <StocktakeForm
            open={sheetOpen}
            options={options}
            onClose={() => setFormOpen(false)}
            onCreated={(message) => {
              setFormOpen(false)
              toast.success(message)
              void queryClient.invalidateQueries({ queryKey: warehouseKeys.stocktakes() })
            }}
          />
        </>
      )}
    </Card>
  )
}
