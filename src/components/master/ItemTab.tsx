import { useCallback, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'

import { ConfirmDeleteDialog } from '@/components/common/ConfirmDeleteDialog'
import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { deleteItem, type ItemRow, type MasterCatalog } from '@/lib/master/data'
import { buildItemColumns } from './itemColumns'
import { ItemFormDialog } from './ItemFormDialog'
import type { RunMasterAction } from './useMasterCatalog'

interface ItemTabProps {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  canDelete?: boolean
  isAdmin: boolean
  run: RunMasterAction
}

export function ItemTab({ catalog, busy, canEdit, canDelete = false, isAdmin, run }: ItemTabProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ItemRow | null>(null)
  const [deleting, setDeleting] = useState<ItemRow | null>(null)
  const [formKey, setFormKey] = useState(0)

  const openForm = useCallback((row: ItemRow | null) => {
    setEditing(row)
    setFormKey((key) => key + 1)
    setOpen(true)
  }, [])

  async function confirmDelete() {
    if (!deleting) return
    await run(() => deleteItem(deleting.id), 'Item dihapus.')
    setDeleting(null)
  }

  const columns = useMemo(
    () => buildItemColumns({ busy, canEdit, canDelete, isAdmin, onEdit: openForm, onDelete: setDeleting }),
    [busy, canDelete, canEdit, isAdmin, openForm],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Item</CardTitle>
        <CardDescription>
          {isAdmin
            ? 'Butuh kategori dan satuan dasar. Batas pemakaian bulanan boleh dikosongkan.'
            : 'Butuh kategori dan satuan dasar. Harga acuan dan batas pemakaian hanya diubah Admin.'}
        </CardDescription>
        {canEdit && (
          <CardAction>
            <Button onClick={() => openForm(null)} disabled={busy}>
              <Plus />
              Tambah item
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={catalog.items}
          searchPlaceholder="Cari kode, nama, atau kategori…"
          emptyTitle="Belum ada item."
          pageSize={15}
          initialSorting={[{ id: 'code', desc: false }]}
        />
      </CardContent>
      {canEdit && (
        <ItemFormDialog
          key={formKey}
          open={open}
          onOpenChange={setOpen}
          editing={editing}
          catalog={catalog}
          isAdmin={isAdmin}
          busy={busy}
          run={run}
        />
      )}
      <ConfirmDeleteDialog
        open={deleting !== null}
        title={`Hapus item "${deleting?.name ?? ''}"?`}
        description="Item akan dihapus permanen. Jika masih digunakan pada transaksi stok, shift, atau pembelian, penghapusan akan ditolak otomatis."
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </Card>
  )
}
