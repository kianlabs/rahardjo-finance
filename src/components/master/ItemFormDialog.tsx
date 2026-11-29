import { useState, type FormEvent } from 'react'

import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import {
  createItem,
  createItemBasic,
  updateItem,
  updateItemBasic,
  type ItemRow,
  type MasterCatalog,
} from '@/lib/master/data'
import { SelectField, TextField } from './fields'
import { MasterFormDialog } from './MasterFormDialog'
import { parseAmount } from './parseAmount'
import type { RunMasterAction } from './useMasterCatalog'

interface ItemFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: ItemRow | null
  catalog: MasterCatalog
  isAdmin: boolean
  busy: boolean
  run: RunMasterAction
}

export function ItemFormDialog({ open, onOpenChange, editing, catalog, isAdmin, busy, run }: ItemFormDialogProps) {
  const [code, setCode] = useState(editing?.code ?? '')
  const [name, setName] = useState(editing?.name ?? '')
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? '')
  const [baseUnitId, setBaseUnitId] = useState(editing?.baseUnitId ?? '')
  const [minStock, setMinStock] = useState(editing ? String(editing.minStockAlert) : '0')
  const [cost, setCost] = useState(editing ? String(editing.defaultUnitCost) : '0')
  const [limit, setLimit] = useState(editing?.monthlyUsageLimit == null ? '' : String(editing.monthlyUsageLimit))
  const [formError, setFormError] = useState<string | null>(null)

  async function save(action: Parameters<RunMasterAction>[0], success: string) {
    const error = await run(action, success)
    setFormError(error)
    if (!error) onOpenChange(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const minStockAlert = parseAmount(minStock)
    if (minStockAlert == null || Number.isNaN(minStockAlert)) {
      setFormError('Stok minimum harus berupa angka.')
      return
    }
    const basic = { code, name, categoryId, baseUnitId, minStockAlert }
    if (!isAdmin) {
      setFormError(null)
      if (editing) await save(() => updateItemBasic(editing.id, basic), 'Item diperbarui.')
      else await save(() => createItemBasic(basic), 'Item tersimpan.')
      return
    }
    const defaultUnitCost = parseAmount(cost)
    const monthlyUsageLimit = limit.trim() ? parseAmount(limit) : null
    if (defaultUnitCost == null || Number.isNaN(defaultUnitCost) || Number.isNaN(monthlyUsageLimit)) {
      setFormError('Harga acuan dan batas pemakaian harus berupa angka.')
      return
    }
    setFormError(null)
    const full = { ...basic, defaultUnitCost, monthlyUsageLimit }
    if (editing) await save(() => updateItem(editing.id, full), 'Item diperbarui.')
    else await save(() => createItem(full), 'Item tersimpan.')
  }

  const missingRefs = catalog.categories.length === 0 || catalog.units.length === 0

  return (
    <MasterFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Ubah item' : 'Tambah item'}
      description={
        editing
          ? `Mengubah: ${editing.code} · ${editing.name}`
          : missingRefs
            ? 'Buat kategori dan satuan dulu sebelum menambah item.'
            : 'Butuh kategori dan satuan dasar.'
      }
      error={formError}
      busy={busy}
      submitLabel={editing ? 'Simpan perubahan' : 'Simpan'}
      submitDisabled={missingRefs}
      onSubmit={submit}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="item-code" label="Kode" value={code} onChange={setCode} required autoFocus helper="Huruf, angka, garis bawah, atau tanda hubung." />
        <TextField id="item-name" label="Nama" value={name} onChange={setName} required />
        <SelectField
          id="item-category"
          label="Kategori"
          value={categoryId}
          onChange={setCategoryId}
          placeholder="Pilih kategori"
          options={catalog.categories.map((row) => ({ value: row.id, label: row.name }))}
          required
        />
        <SelectField
          id="item-base-unit"
          label="Satuan dasar"
          value={baseUnitId}
          onChange={setBaseUnitId}
          placeholder="Pilih satuan"
          options={catalog.units.map((row) => ({ value: row.id, label: `${row.symbol} · ${row.name}` }))}
          required
        />
        <TextField id="item-min-stock" label="Stok minimum" value={minStock} onChange={setMinStock} inputMode="decimal" required />
        {isAdmin && (
          <>
            <div className="grid content-start gap-1.5">
              <Label htmlFor="item-cost">
                Harga acuan<span className="ml-0.5 text-destructive">*</span>
              </Label>
              <CurrencyInput
                id="item-cost"
                value={cost}
                onValueChange={setCost}
                required
                className="h-11 text-base md:h-9 md:text-sm"
              />
            </div>
            <TextField
              id="item-limit"
              label="Batas pemakaian / bulan"
              value={limit}
              onChange={setLimit}
              inputMode="decimal"
              helper="Boleh dikosongkan."
            />
          </>
        )}
      </div>
    </MasterFormDialog>
  )
}
