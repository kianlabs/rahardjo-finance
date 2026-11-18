import { useState, type FormEvent } from 'react'

import { createConversion, type MasterCatalog } from '@/lib/master/data'
import { SelectField, TextField } from './fields'
import { MasterFormDialog } from './MasterFormDialog'
import { parseAmount } from './parseAmount'
import type { RunMasterAction } from './useMasterCatalog'

interface ConversionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  catalog: MasterCatalog
  busy: boolean
  run: RunMasterAction
}

export function ConversionFormDialog({ open, onOpenChange, catalog, busy, run }: ConversionFormDialogProps) {
  const [itemId, setItemId] = useState('')
  const [fromUnitId, setFromUnitId] = useState('')
  const [multiplier, setMultiplier] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const item = catalog.items.find((row) => row.id === itemId)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = parseAmount(multiplier)
    if (!item || value == null || Number.isNaN(value)) return
    const error = await run(
      () => createConversion({ itemId, fromUnitId, baseUnitId: item.baseUnitId, multiplier: value }),
      'Konversi tersimpan.',
    )
    setFormError(error)
    if (!error) onOpenChange(false)
  }

  return (
    <MasterFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Tambah konversi"
      description="Berapa satuan dasar yang didapat dari satu satuan pembelian. Contoh: 1 kg = 1000 gr."
      error={formError}
      busy={busy}
      submitLabel="Simpan"
      submitDisabled={!item}
      onSubmit={submit}
    >
      <SelectField
        id="conversion-item"
        label="Item"
        value={itemId}
        onChange={setItemId}
        placeholder="Pilih item"
        options={catalog.items.filter((row) => row.isActive).map((row) => ({ value: row.id, label: row.name }))}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="conversion-from-unit"
          label="Satuan pembelian"
          value={fromUnitId}
          onChange={setFromUnitId}
          placeholder="Pilih satuan"
          options={catalog.units.filter((row) => row.id !== item?.baseUnitId).map((row) => ({ value: row.id, label: row.symbol }))}
          required
        />
        <TextField
          id="conversion-multiplier"
          label={item ? `Pengali ke ${item.baseUnitSymbol}` : 'Pengali'}
          value={multiplier}
          onChange={setMultiplier}
          inputMode="decimal"
          required
          helper="Harus lebih besar dari 0."
        />
      </div>
    </MasterFormDialog>
  )
}
