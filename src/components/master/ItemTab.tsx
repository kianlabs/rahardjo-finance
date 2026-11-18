import { useCallback, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'

import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ItemRow, MasterCatalog } from '@/lib/master/data'
import { buildItemColumns } from './itemColumns'
import { ItemFormDialog } from './ItemFormDialog'
import type { RunMasterAction } from './useMasterCatalog'

interface ItemTabProps {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  isAdmin: boolean
  run: RunMasterAction
  onToggle: (id: string, isActive: boolean) => void
}

export function ItemTab({ catalog, busy, canEdit, isAdmin, run, onToggle }: ItemTabProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<ItemRow | null>(null)
  const [formKey, setFormKey] = useState(0)

  const openForm = useCallback((row: ItemRow | null) => {
    setEditing(row)
    setFormKey((key) => key + 1)
    setOpen(true)
  }, [])

  const columns = useMemo(
    () => buildItemColumns({ busy, canEdit, isAdmin, onEdit: openForm, onToggle }),
    [busy, canEdit, isAdmin, openForm, onToggle],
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
          getRowClassName={(row) => (row.isActive ? undefined : 'text-muted-foreground')}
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
    </Card>
  )
}
