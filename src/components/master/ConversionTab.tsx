import { useMemo, useState } from 'react'
import { Lock, Plus } from 'lucide-react'

import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog'
import { FeatureGuide } from '@/components/common/FeatureGuide'
import { DataTable } from '@/components/data-table/DataTable'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { deleteConversion, type ConversionRow, type MasterCatalog } from '@/lib/master/data'
import { ConversionFormDialog } from './ConversionFormDialog'
import { ActionHeader, RowActions } from './masterCells'
import type { RunMasterAction } from './useMasterCatalog'

interface ConversionTabProps {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  run: RunMasterAction
}

const helper = dataColumnHelper<ConversionRow>()

export function ConversionTab({ catalog, busy, canEdit, run }: ConversionTabProps) {
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<ConversionRow | null>(null)
  const [formKey, setFormKey] = useState(0)

  function openForm() {
    setFormKey((key) => key + 1)
    setOpen(true)
  }

  async function confirmDelete() {
    if (!deleting) return
    await run(() => deleteConversion(deleting.id), 'Konversi satuan dihapus.')
    setDeleting(null)
  }

  const columns = useMemo(
    () =>
      [
        helper.accessor('itemName', { header: 'Item', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
        helper.accessor('fromUnitSymbol', { header: 'Satuan pembelian', cell: ({ getValue }) => `1 ${getValue()}` }),
        helper.accessor('multiplier', {
          header: 'Setara satuan dasar',
          meta: { align: 'right' },
          cell: ({ row }) => `${row.original.multiplier.toLocaleString('id-ID')} ${row.original.toUnitSymbol}`,
        }),
        ...(canEdit
          ? [
              helper.display({
                id: 'action',
                header: ActionHeader,
                cell: ({ row }) => (
                  <RowActions
                    label={`${row.original.itemName} (${row.original.fromUnitSymbol})`}
                    busy={busy}
                    onDelete={() => setDeleting(row.original)}
                  />
                ),
              }),
            ]
          : []),
      ] as DataTableColumn<ConversionRow>[],
    [busy, canEdit],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Konversi satuan</CardTitle>
        <CardDescription>Berapa satuan dasar yang didapat dari satu satuan pembelian. Contoh: 1 kg = 1000 gr.</CardDescription>
        {canEdit && (
          <CardAction>
            <Button onClick={openForm} disabled={busy}>
              <Plus />
              Tambah konversi
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        <FeatureGuide
          title="Cara pakai Konversi Satuan"
          summary="Mengubah satuan beli (dari supplier) menjadi satuan pakai (oleh barista) secara otomatis."
          steps={[
            'Pilih item yang satuan belinya berbeda dengan satuan catat barista (misal beli Kopi per pack, tapi barista timbang per gr).',
            'Isi 1 satuan pembelian setara berapa satuan dasar (contoh: 1 pack = 1000 gr, atau 1 pcs Susu UHT = 1000 ml).',
            'Saat Admin mencatat Penerimaan Barang dalam satuan beli, sistem otomatis mengonversi stok ke satuan dasar dan menghitung modal per satuan dasar.',
          ]}
          tip="Jika satuan beli dan satuan pakai sudah sama (contoh: Cup Plastik dibeli per pcs dan dihitung per pcs), Anda tidak perlu membuat konversi."
        />
        {!canEdit && (
          <Alert>
            <Lock />
            <AlertDescription>Konversi satuan hanya diubah Admin (Finance). Barista tidak bisa mengubahnya.</AlertDescription>
          </Alert>
        )}
        <DataTable
          columns={columns}
          data={catalog.conversions}
          searchPlaceholder="Cari item atau satuan…"
          emptyTitle="Belum ada konversi."
          initialSorting={[{ id: 'itemName', desc: false }]}
        />
      </CardContent>
      {canEdit && (
        <ConversionFormDialog key={formKey} open={open} onOpenChange={setOpen} catalog={catalog} busy={busy} run={run} />
      )}
      <ConfirmDeleteDialog
        open={deleting !== null}
        title={`Hapus konversi ${deleting?.itemName ?? ''}?`}
        description={
          deleting
            ? `Konversi 1 ${deleting.fromUnitSymbol} = ${deleting.multiplier.toLocaleString('id-ID')} ${deleting.toUnitSymbol} akan dihapus permanen.`
            : ''
        }
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </Card>
  )
}
