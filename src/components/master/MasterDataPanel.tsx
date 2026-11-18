import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

import { Card } from '../common/Card'
import {
  createCategory,
  createConversion,
  createItem,
  createUnit,
  createVendor,
  fetchMasterCatalog,
  setItemActive,
  setVendorActive,
  type MasterCatalog,
} from '../../lib/master/data'

const fieldClass =
  'w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800'

function parseAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (!trimmed) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : Number.NaN
}

export function MasterDataPanel({ canEdit = false }: { canEdit?: boolean }) {
  const [catalog, setCatalog] = useState<MasterCatalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function reload() {
    setLoading(true)
    const result = await fetchMasterCatalog()
    setCatalog(result.data)
    setError(result.error)
    setLoading(false)
  }

  useEffect(() => {
    let cancelled = false
    fetchMasterCatalog().then((result) => {
      if (cancelled) return
      setCatalog(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function run(action: () => Promise<{ success: boolean; error: string | null }>, success: string) {
    setBusy(true)
    setNotice(null)
    setError(null)
    const result = await action()
    if (!result.success) {
      setError(result.error)
      setBusy(false)
      return
    }
    setNotice(success)
    await reload()
    setBusy(false)
  }

  return (
    <div className="space-y-6">
      <Card
        title="Master data"
        subtitle="Kategori, satuan, vendor, item, dan konversi diisi sendiri oleh admin. Data ini yang dipakai gudang dan penerimaan."
      >
        {error && <p className="text-sm text-red-700 mb-3">{error}</p>}
        {notice && <p className="text-sm text-emerald-800 mb-3">{notice}</p>}
        {!canEdit && (
          <p className="text-sm text-coffee-700">
            Barista dapat melihat master data. Satuan, konversi, batas pemakaian, dan ambang peringatan hanya diubah Admin.
          </p>
        )}
        {loading && <p className="text-sm text-coffee-700">Memuat master data...</p>}
      </Card>

      {catalog && (
        <>
          <CategoryForm busy={busy} canEdit={canEdit} categories={catalog.categories} onCreate={(input) => run(() => createCategory(input), 'Kategori tersimpan.')} />
          <UnitForm busy={busy} canEdit={canEdit} units={catalog.units} onCreate={(input) => run(() => createUnit(input), 'Satuan tersimpan.')} />
          <VendorForm
            busy={busy}
            canEdit={canEdit}
            vendors={catalog.vendors}
            onCreate={(input) => run(() => createVendor(input), 'Vendor tersimpan.')}
            onToggle={(id, isActive) => run(() => setVendorActive(id, isActive), 'Status vendor diperbarui.')}
          />
          <ItemForm
            busy={busy}
            canEdit={canEdit}
            catalog={catalog}
            onCreate={(input) => run(() => createItem(input), 'Item tersimpan.')}
            onToggle={(id, isActive) => run(() => setItemActive(id, isActive), 'Status item diperbarui.')}
          />
          <ConversionForm
            busy={busy}
            canEdit={canEdit}
            catalog={catalog}
            onCreate={(input) => run(() => createConversion(input), 'Konversi tersimpan.')}
          />
        </>
      )}
    </div>
  )
}

function CategoryForm({
  categories,
  busy,
  canEdit,
  onCreate,
}: {
  categories: MasterCatalog['categories']
  busy: boolean
  canEdit: boolean
  onCreate: (input: { name: string; description: string }) => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    onCreate({ name, description })
    setName('')
    setDescription('')
  }

  return (
    <Card title="Kategori" subtitle="Kelompok bahan, misalnya biji, susu, atau kemasan.">
      {canEdit && (
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <Field label="Nama" value={name} onChange={setName} />
        <Field label="Keterangan" value={description} onChange={setDescription} />
        <SaveButton busy={busy} />
      </form>
      )}
      <NameList empty="Belum ada kategori." rows={categories.map((row) => row.name)} />
    </Card>
  )
}

function UnitForm({
  units,
  busy,
  canEdit,
  onCreate,
}: {
  units: MasterCatalog['units']
  busy: boolean
  canEdit: boolean
  onCreate: (input: { name: string; symbol: string }) => void
}) {
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    onCreate({ name, symbol })
    setName('')
    setSymbol('')
  }

  return (
    <Card title="Satuan" subtitle="Satuan dasar dan satuan pembelian. Enam satuan awal sudah ada dan bisa ditambah.">
      {canEdit && (
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_160px_auto] md:items-end">
        <Field label="Nama" value={name} onChange={setName} />
        <Field label="Simbol" value={symbol} onChange={setSymbol} />
        <SaveButton busy={busy} />
      </form>
      )}
      <NameList empty="Belum ada satuan." rows={units.map((row) => `${row.name} (${row.symbol})`)} />
    </Card>
  )
}

function VendorForm({
  vendors,
  busy,
  canEdit,
  onCreate,
  onToggle,
}: {
  vendors: MasterCatalog['vendors']
  busy: boolean
  canEdit: boolean
  onCreate: (input: { name: string; contactPerson: string; phone: string; address: string }) => void
  onToggle: (id: string, isActive: boolean) => void
}) {
  const [name, setName] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    onCreate({ name, contactPerson, phone, address })
    setName('')
    setContactPerson('')
    setPhone('')
    setAddress('')
  }

  return (
    <Card title="Vendor" subtitle="Supplier yang muncul di penerimaan barang.">
      {canEdit && (
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        <Field label="Nama" value={name} onChange={setName} />
        <Field label="Kontak" value={contactPerson} onChange={setContactPerson} />
        <Field label="Telepon" value={phone} onChange={setPhone} />
        <Field label="Alamat" value={address} onChange={setAddress} />
        <div className="md:col-span-2">
          <SaveButton busy={busy} />
        </div>
      </form>
      )}
      <ul className="mt-4 space-y-2">
        {vendors.length === 0 && <li className="text-sm text-coffee-600">Belum ada vendor.</li>}
        {vendors.map((vendor) => (
          <li key={vendor.id} className="flex items-center justify-between gap-3 text-sm">
            <span className={vendor.isActive ? 'text-coffee-950' : 'text-coffee-500'}>
              {vendor.name}
              {!vendor.isActive && ' · nonaktif'}
            </span>
            {canEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onToggle(vendor.id, !vendor.isActive)}
              className="text-xs font-medium text-coffee-800 disabled:opacity-50"
            >
              {vendor.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ItemForm({
  catalog,
  busy,
  canEdit,
  onCreate,
  onToggle,
}: {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  onCreate: (input: {
    code: string
    name: string
    categoryId: string
    baseUnitId: string
    minStockAlert: number
    defaultUnitCost: number
    monthlyUsageLimit: number | null
  }) => void
  onToggle: (id: string, isActive: boolean) => void
}) {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [baseUnitId, setBaseUnitId] = useState('')
  const [minStock, setMinStock] = useState('0')
  const [cost, setCost] = useState('0')
  const [limit, setLimit] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const minStockAlert = parseAmount(minStock)
    const defaultUnitCost = parseAmount(cost)
    const monthlyUsageLimit = limit.trim() ? parseAmount(limit) : null
    if (
      minStockAlert == null ||
      defaultUnitCost == null ||
      Number.isNaN(minStockAlert) ||
      Number.isNaN(defaultUnitCost) ||
      Number.isNaN(monthlyUsageLimit)
    ) {
      setFormError('Stok minimum, harga acuan, dan batas pemakaian harus berupa angka.')
      return
    }
    setFormError(null)
    onCreate({
      code,
      name,
      categoryId,
      baseUnitId,
      minStockAlert,
      defaultUnitCost,
      monthlyUsageLimit,
    })
  }

  return (
    <Card title="Item" subtitle="Butuh kategori dan satuan dasar. Batas pemakaian bulanan boleh dikosongkan.">
      {canEdit && (
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        {formError && <p className="md:col-span-2 text-sm text-red-700">{formError}</p>}
        <Field label="Kode" value={code} onChange={setCode} />
        <Field label="Nama" value={name} onChange={setName} />
        <Select label="Kategori" value={categoryId} onChange={setCategoryId} placeholder="Pilih kategori">
          {catalog.categories.map((row) => (
            <option key={row.id} value={row.id}>{row.name}</option>
          ))}
        </Select>
        <Select label="Satuan dasar" value={baseUnitId} onChange={setBaseUnitId} placeholder="Pilih satuan">
          {catalog.units.map((row) => (
            <option key={row.id} value={row.id}>{row.symbol} · {row.name}</option>
          ))}
        </Select>
        <Field label="Stok minimum" value={minStock} onChange={setMinStock} />
        <Field label="Harga acuan" value={cost} onChange={setCost} />
        <Field label="Batas pemakaian / bulan" value={limit} onChange={setLimit} />
        <div className="flex items-end">
          <SaveButton busy={busy || catalog.categories.length === 0 || catalog.units.length === 0} />
        </div>
      </form>
      )}
      <ul className="mt-4 space-y-2">
        {catalog.items.length === 0 && <li className="text-sm text-coffee-600">Belum ada item.</li>}
        {catalog.items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
            <span className={item.isActive ? 'text-coffee-950' : 'text-coffee-500'}>
              {item.code} · {item.name} · {item.baseUnitSymbol}
              {!item.isActive && ' · nonaktif'}
            </span>
            {canEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onToggle(item.id, !item.isActive)}
              className="text-xs font-medium text-coffee-800 disabled:opacity-50"
            >
              {item.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ConversionForm({
  catalog,
  busy,
  canEdit,
  onCreate,
}: {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  onCreate: (input: { itemId: string; fromUnitId: string; baseUnitId: string; multiplier: number }) => void
}) {
  const [itemId, setItemId] = useState('')
  const [fromUnitId, setFromUnitId] = useState('')
  const [multiplier, setMultiplier] = useState('')
  const item = catalog.items.find((row) => row.id === itemId)

  function submit(event: FormEvent) {
    event.preventDefault()
    const value = parseAmount(multiplier)
    if (!item || value == null || Number.isNaN(value)) return
    onCreate({ itemId, fromUnitId, baseUnitId: item.baseUnitId, multiplier: value })
  }

  return (
    <Card title="Konversi satuan" subtitle="Berapa satuan dasar yang didapat dari satu satuan pembelian. Contoh: 1 kg = 1000 gr.">
      {canEdit && (
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-3 md:items-end">
        <Select label="Item" value={itemId} onChange={setItemId} placeholder="Pilih item">
          {catalog.items.filter((row) => row.isActive).map((row) => (
            <option key={row.id} value={row.id}>{row.name}</option>
          ))}
        </Select>
        <Select label="Satuan pembelian" value={fromUnitId} onChange={setFromUnitId} placeholder="Pilih satuan">
          {catalog.units.filter((row) => row.id !== item?.baseUnitId).map((row) => (
            <option key={row.id} value={row.id}>{row.symbol}</option>
          ))}
        </Select>
        <Field label={item ? `Pengali ke ${item.baseUnitSymbol}` : 'Pengali'} value={multiplier} onChange={setMultiplier} />
        <SaveButton busy={busy || !item} />
      </form>
      )}
      <NameList
        empty="Belum ada konversi."
        rows={catalog.conversions.map(
          (row) => `${row.itemName}: 1 ${row.fromUnitSymbol} = ${row.multiplier} ${row.toUnitSymbol}`
        )}
      />
    </Card>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-coffee-800 mb-1">{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass} />
    </label>
  )
}

function Select({
  label,
  value,
  onChange,
  placeholder,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-coffee-800 mb-1">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
        <option value="">{placeholder}</option>
        {children}
      </select>
    </label>
  )
}

function SaveButton({ busy }: { busy: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="px-4 py-2 rounded-lg bg-coffee-800 text-white text-sm font-medium disabled:opacity-50"
    >
      Simpan
    </button>
  )
}

function NameList({ rows, empty }: { rows: string[]; empty: string }) {
  return (
    <ul className="mt-4 space-y-1">
      {rows.length === 0 && <li className="text-sm text-coffee-600">{empty}</li>}
      {rows.map((row, index) => (
        <li key={`${row}-${index}`} className="text-sm text-coffee-900">{row}</li>
      ))}
    </ul>
  )
}
