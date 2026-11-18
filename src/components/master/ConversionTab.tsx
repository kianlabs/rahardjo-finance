import { useState } from 'react'
import { Lock, Plus } from 'lucide-react'

import { DataTable } from '@/components/data-table/DataTable'
import { dataColumnHelper, type DataTableColumn } from '@/components/data-table/features'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ConversionRow, MasterCatalog } from '@/lib/master/data'
import { ConversionFormDialog } from './ConversionFormDialog'
import type { RunMasterAction } from './useMasterCatalog'

interface ConversionTabProps {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  run: RunMasterAction
}

const helper = dataColumnHelper<ConversionRow>()

const columns = [
  helper.accessor('itemName', { header: 'Item', cell: ({ getValue }) => <span className="font-medium">{getValue()}</span> }),
  helper.accessor('fromUnitSymbol', { header: 'Satuan pembelian', cell: ({ getValue }) => `1 ${getValue()}` }),
  helper.accessor('multiplier', {
    header: 'Setara satuan dasar',
    meta: { align: 'right' },
    cell: ({ row }) => `${row.original.multiplier.toLocaleString('id-ID')} ${row.original.toUnitSymbol}`,
  }),
] as DataTableColumn<ConversionRow>[]

export function ConversionTab({ catalog, busy, canEdit, run }: ConversionTabProps) {
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)

  function openForm() {
    setFormKey((key) => key + 1)
    setOpen(true)
  }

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
    </Card>
  )
}
