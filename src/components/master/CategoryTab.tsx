import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { Loader2, Plus } from 'lucide-react'

import { DataTable } from '@/components/data-table/DataTable'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { createCategory, deleteCategory, updateCategory, type CategoryRow } from '@/lib/master/data'
import { TextField } from './fields'
import { ActionHeader, RowActions } from './masterCells'
import { MasterFormDialog } from './MasterFormDialog'
import type { RunMasterAction } from './useMasterCatalog'

interface CategoryTabProps {
  categories: CategoryRow[]
  busy: boolean
  canEdit: boolean
  canDelete?: boolean
  run: RunMasterAction
}

const helper = dataColumnHelper<CategoryRow>()

export function CategoryTab({ categories, busy, canEdit, canDelete = false, run }: CategoryTabProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CategoryRow | null>(null)
  const [deleting, setDeleting] = useState<CategoryRow | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const openForm = useCallback((row: CategoryRow | null) => {
    setEditing(row)
    setName(row?.name ?? '')
    setDescription(row?.description ?? '')
    setFormError(null)
    setOpen(true)
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { name, description }
    const error = editing
      ? await run(() => updateCategory(editing.id, input), 'Kategori diperbarui.')
      : await run(() => createCategory(input), 'Kategori tersimpan.')
    setFormError(error)
    if (!error) setOpen(false)
  }

  async function confirmDelete() {
    if (!deleting) return
    const error = await run(() => deleteCategory(deleting.id), 'Kategori dihapus.')
    if (!error) setDeleting(null)
    else setDeleting(null)
  }

  const columns = useMemo(
    () =>
      [
        helper.accessor('name', { header: 'Nama', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
        helper.accessor((row) => row.description ?? '', { id: 'description', header: 'Keterangan', cell: ({ getValue }) => getValue() || '—' }),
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
      ] as DataTableColumn<CategoryRow>[],
    [busy, canDelete, canEdit, openForm],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kategori</CardTitle>
        <CardDescription>Kelompok bahan, misalnya biji, susu, atau kemasan.</CardDescription>
        {canEdit && (
          <CardAction>
            <Button onClick={() => openForm(null)} disabled={busy}>
              <Plus />
              Tambah kategori
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={categories}
          searchPlaceholder="Cari kategori…"
          emptyTitle="Belum ada kategori."
          initialSorting={[{ id: 'name', desc: false }]}
        />
      </CardContent>
      <MasterFormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? 'Ubah kategori' : 'Tambah kategori'}
        description={editing ? `Mengubah: ${editing.name}` : 'Kategori baru langsung bisa dipilih saat membuat item.'}
        error={formError}
        busy={busy}
        submitLabel={editing ? 'Simpan perubahan' : 'Simpan'}
        onSubmit={submit}
      >
        <TextField id="category-name" label="Nama" value={name} onChange={setName} required autoFocus />
        <TextField id="category-description" label="Keterangan" value={description} onChange={setDescription} helper="Opsional, maksimal 200 karakter." />
      </MasterFormDialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !busy) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus kategori &ldquo;{deleting?.name}&rdquo;?</AlertDialogTitle>
            <AlertDialogDescription>
              Kategori akan dihapus permanen. Jika masih digunakan oleh item bahan baku, penghapusan akan ditolak otomatis.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              onClick={(event) => {
                event.preventDefault()
                void confirmDelete()
              }}
            >
              {busy && <Loader2 className="animate-spin" />}
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
