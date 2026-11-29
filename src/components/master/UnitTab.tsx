import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'

import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog'
import { DataTable } from '@/components/data-table/DataTable'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { createUnit, deleteUnit, updateUnit, type UnitRow } from '@/lib/master/data'
import { TextField } from './fields'
import { ActionHeader, RowActions } from './masterCells'
import { MasterFormDialog } from './MasterFormDialog'
import type { RunMasterAction } from './useMasterCatalog'

interface UnitTabProps {
  units: UnitRow[]
  busy: boolean
  canEdit: boolean
  canDelete?: boolean
  run: RunMasterAction
}

const helper = dataColumnHelper<UnitRow>()

export function UnitTab({ units, busy, canEdit, canDelete = false, run }: UnitTabProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<UnitRow | null>(null)
  const [deleting, setDeleting] = useState<UnitRow | null>(null)
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const openForm = useCallback((row: UnitRow | null) => {
    setEditing(row)
    setName(row?.name ?? '')
    setSymbol(row?.symbol ?? '')
    setFormError(null)
    setOpen(true)
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { name, symbol }
    const error = editing
      ? await run(() => updateUnit(editing.id, input), 'Satuan diperbarui.')
      : await run(() => createUnit(input), 'Satuan tersimpan.')
    setFormError(error)
    if (!error) setOpen(false)
  }

  async function confirmDelete() {
    if (!deleting) return
    await run(() => deleteUnit(deleting.id), 'Satuan dihapus.')
    setDeleting(null)
  }

  const columns = useMemo(
    () =>
      [
        helper.accessor('name', { header: 'Nama', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
        helper.accessor('symbol', { header: 'Simbol', cell: ({ getValue }) => <span className="font-mono text-xs">{getValue()}</span> }),
        ...(canEdit
          ? [
              helper.display({
                id: 'action',
                header: ActionHeader,
                cell: ({ row }) => (
                  <RowActions
                    label={row.original.name}
                    busy={busy}
                    onEdit={() => openForm(row.original)}
                    onDelete={canDelete ? () => setDeleting(row.original) : undefined}
                  />
                ),
              }),
            ]
          : []),
      ] as DataTableColumn<UnitRow>[],
    [busy, canDelete, canEdit, openForm],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Satuan</CardTitle>
        <CardDescription>Satuan dasar dan satuan pembelian. Enam satuan awal sudah ada dan bisa ditambah.</CardDescription>
        {canEdit && (
          <CardAction>
            <Button onClick={() => openForm(null)} disabled={busy}>
              <Plus />
              Tambah satuan
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={units}
          searchPlaceholder="Cari satuan…"
          emptyTitle="Belum ada satuan."
          initialSorting={[{ id: 'name', desc: false }]}
        />
      </CardContent>
      <MasterFormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? 'Ubah satuan' : 'Tambah satuan'}
        description={editing ? `Mengubah: ${editing.name} (${editing.symbol})` : 'Contoh: Kilogram dengan simbol kg.'}
        error={formError}
        busy={busy}
        submitLabel={editing ? 'Simpan perubahan' : 'Simpan'}
        onSubmit={submit}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <TextField id="unit-name" label="Nama" value={name} onChange={setName} required autoFocus />
          <TextField id="unit-symbol" label="Simbol" value={symbol} onChange={setSymbol} required helper="Maksimal 12 karakter." />
        </div>
      </MasterFormDialog>
      <ConfirmDeleteDialog
        open={deleting !== null}
        title={`Hapus satuan "${deleting?.name ?? ''}"?`}
        description="Satuan akan dihapus permanen. Jika masih digunakan oleh item atau konversi, penghapusan akan ditolak otomatis."
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </Card>
  )
}
