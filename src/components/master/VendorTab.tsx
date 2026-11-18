import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'

import { DataTable } from '@/components/data-table/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { createVendor, updateVendor, type VendorRow } from '@/lib/master/data'
import { TextField } from './fields'
import { MasterFormDialog } from './MasterFormDialog'
import type { RunMasterAction } from './useMasterCatalog'
import { buildVendorColumns } from './vendorColumns'

interface VendorTabProps {
  vendors: VendorRow[]
  busy: boolean
  canEdit: boolean
  run: RunMasterAction
  onToggle: (id: string, isActive: boolean) => void
}

export function VendorTab({ vendors, busy, canEdit, run, onToggle }: VendorTabProps) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<VendorRow | null>(null)
  const [name, setName] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const openForm = useCallback((row: VendorRow | null) => {
    setEditing(row)
    setName(row?.name ?? '')
    setContactPerson(row?.contactPerson ?? '')
    setPhone(row?.phone ?? '')
    setAddress(row?.address ?? '')
    setFormError(null)
    setOpen(true)
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { name, contactPerson, phone, address }
    const error = editing
      ? await run(() => updateVendor(editing.id, input), 'Vendor diperbarui.')
      : await run(() => createVendor(input), 'Vendor tersimpan.')
    setFormError(error)
    if (!error) setOpen(false)
  }

  const columns = useMemo(
    () => buildVendorColumns({ busy, canEdit, onEdit: openForm, onToggle }),
    [busy, canEdit, openForm, onToggle],
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vendor</CardTitle>
        <CardDescription>Supplier yang muncul di penerimaan barang.</CardDescription>
        {canEdit && (
          <CardAction>
            <Button onClick={() => openForm(null)} disabled={busy}>
              <Plus />
              Tambah vendor
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        <DataTable
          columns={columns}
          data={vendors}
          searchPlaceholder="Cari vendor, kontak, atau telepon…"
          emptyTitle="Belum ada vendor."
          initialSorting={[{ id: 'name', desc: false }]}
          getRowClassName={(row) => (row.isActive ? undefined : 'text-muted-foreground')}
        />
      </CardContent>
      <MasterFormDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? 'Ubah vendor' : 'Tambah vendor'}
        description={editing ? `Mengubah: ${editing.name}` : 'Vendor aktif bisa dipilih saat penerimaan barang.'}
        error={formError}
        busy={busy}
        submitLabel={editing ? 'Simpan perubahan' : 'Simpan'}
        onSubmit={submit}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="vendor-name" label="Nama" value={name} onChange={setName} required autoFocus />
          <TextField id="vendor-contact" label="Kontak" value={contactPerson} onChange={setContactPerson} />
          <TextField id="vendor-phone" label="Telepon" value={phone} onChange={setPhone} inputMode="tel" />
          <TextField id="vendor-address" label="Alamat" value={address} onChange={setAddress} />
        </div>
      </MasterFormDialog>
    </Card>
  )
}
