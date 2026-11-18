import { useEffect, useState, type FormEvent, type ReactNode } from 'react'

import { Card } from '../common/Card'
import {
  createCategory,
  createConversion,
  createItem,
  createItemBasic,
  createUnit,
  createVendor,
  fetchMasterCatalog,
  setItemActive,
  setVendorActive,
  updateCategory,
  updateItem,
  updateItemBasic,
  updateUnit,
  updateVendor,
  type ItemBasicInput,
  type ItemInput,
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

// Batas edit per section (doc 03 + keputusan Kyan 2026-11-18):
// - Barista + Admin boleh edit Kategori, Satuan, Vendor, Item (betulkan salah
//   ketik). RLS + trigger DB membatasi kolom keuangan untuk barista.
// - Konversi satuan TETAP Admin-only (doc 03: Finance/ADMIN-controlled).
// - Harga acuan + batas pemakaian item TETAP Admin-only (kolom keuangan).
export function MasterDataPanel({ isAdmin = false }: { isAdmin?: boolean }) {
  const [catalog, setCatalog] = useState<MasterCatalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const canEditBasic = true
  const canEditConversion = isAdmin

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
        subtitle="Kategori, satuan, vendor, dan item bisa diedit untuk membetulkan salah ketik. Konversi satuan dan batas pemakaian hanya diubah Admin. Data ini yang dipakai gudang dan penerimaan."
      >
        {error && <p className="text-sm text-red-700 mb-3">{error}</p>}
        {notice && <p className="text-sm text-emerald-800 mb-3">{notice}</p>}
        {!isAdmin && (
          <p className="text-sm text-coffee-700">
            Barista dapat mengedit kategori, satuan, vendor, dan item. Konversi satuan, harga acuan, dan batas pemakaian hanya diubah Admin.
          </p>
        )}
        {loading && <p className="text-sm text-coffee-700">Memuat master data...</p>}
      </Card>

      {catalog && (
        <>
          <CategoryForm
            busy={busy}
            canEdit={canEditBasic}
            categories={catalog.categories}
            onCreate={(input) => run(() => createCategory(input), 'Kategori tersimpan.')}
            onUpdate={(id, input) => run(() => updateCategory(id, input), 'Kategori diperbarui.')}
          />
          <UnitForm
            busy={busy}
            canEdit={canEditBasic}
            units={catalog.units}
            onCreate={(input) => run(() => createUnit(input), 'Satuan tersimpan.')}
            onUpdate={(id, input) => run(() => updateUnit(id, input), 'Satuan diperbarui.')}
          />
          <VendorForm
            busy={busy}
            canEdit={canEditBasic}
            vendors={catalog.vendors}
            onCreate={(input) => run(() => createVendor(input), 'Vendor tersimpan.')}
            onUpdate={(id, input) => run(() => updateVendor(id, input), 'Vendor diperbarui.')}
            onToggle={(id, isActive) => run(() => setVendorActive(id, isActive), 'Status vendor diperbarui.')}
          />
          <ItemForm
            busy={busy}
            canEdit={canEditBasic}
            isAdmin={isAdmin}
            catalog={catalog}
            onCreate={(input) => run(() => createItem(input), 'Item tersimpan.')}
            onCreateBasic={(input) => run(() => createItemBasic(input), 'Item tersimpan.')}
            onUpdate={(id, input) => run(() => updateItem(id, input), 'Item diperbarui.')}
            onUpdateBasic={(id, input) => run(() => updateItemBasic(id, input), 'Item diperbarui.')}
            onToggle={(id, isActive) => run(() => setItemActive(id, isActive), 'Status item diperbarui.')}
          />
          <ConversionForm
            busy={busy}
            canEdit={canEditConversion}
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
  onUpdate,
}: {
  categories: MasterCatalog['categories']
  busy: boolean
  canEdit: boolean
  onCreate: (input: { name: string; description: string }) => void
  onUpdate: (id: string, input: { name: string; description: string }) => void
}) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const editingRow = categories.find((row) => row.id === editingId) ?? null

  function reset() {
    setName('')
    setDescription('')
    setEditingId(null)
  }

  function startEdit(row: MasterCatalog['categories'][number]) {
    setEditingId(row.id)
    setName(row.name)
    setDescription(row.description ?? '')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (editingId) {
      onUpdate(editingId, { name, description })
    } else {
      onCreate({ name, description })
    }
    reset()
  }

  return (
    <Card title="Kategori" subtitle="Kelompok bahan, misalnya biji, susu, atau kemasan.">
      {canEdit && (
      <>
        {editingRow && (
          <p className="text-sm text-coffee-700 mb-3">
            Mengubah: {editingRow.name}{' '}
            <button type="button" onClick={reset} className="text-xs font-medium text-coffee-800 underline">
              Batal
            </button>
          </p>
        )}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="Nama" value={name} onChange={setName} />
          <Field label="Keterangan" value={description} onChange={setDescription} />
          <SaveButton busy={busy} label={editingId ? 'Simpan perubahan' : 'Simpan'} />
        </form>
      </>
      )}
      <ul className="mt-4 space-y-1">
        {categories.length === 0 && <li className="text-sm text-coffee-600">Belum ada kategori.</li>}
        {categories.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-coffee-900">{row.name}</span>
            {canEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={() => startEdit(row)}
                className="text-xs font-medium text-coffee-800 disabled:opacity-50"
              >
                Ubah
              </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function UnitForm({
  units,
  busy,
  canEdit,
  onCreate,
  onUpdate,
}: {
  units: MasterCatalog['units']
  busy: boolean
  canEdit: boolean
  onCreate: (input: { name: string; symbol: string }) => void
  onUpdate: (id: string, input: { name: string; symbol: string }) => void
}) {
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const editingRow = units.find((row) => row.id === editingId) ?? null

  function reset() {
    setName('')
    setSymbol('')
    setEditingId(null)
  }

  function startEdit(row: MasterCatalog['units'][number]) {
    setEditingId(row.id)
    setName(row.name)
    setSymbol(row.symbol)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (editingId) {
      onUpdate(editingId, { name, symbol })
    } else {
      onCreate({ name, symbol })
    }
    reset()
  }

  return (
    <Card title="Satuan" subtitle="Satuan dasar dan satuan pembelian. Enam satuan awal sudah ada dan bisa ditambah.">
      {canEdit && (
      <>
        {editingRow && (
          <p className="text-sm text-coffee-700 mb-3">
            Mengubah: {editingRow.name} ({editingRow.symbol}){' '}
            <button type="button" onClick={reset} className="text-xs font-medium text-coffee-800 underline">
              Batal
            </button>
          </p>
        )}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-[1fr_160px_auto] md:items-end">
          <Field label="Nama" value={name} onChange={setName} />
          <Field label="Simbol" value={symbol} onChange={setSymbol} />
          <SaveButton busy={busy} label={editingId ? 'Simpan perubahan' : 'Simpan'} />
        </form>
      </>
      )}
      <ul className="mt-4 space-y-1">
        {units.length === 0 && <li className="text-sm text-coffee-600">Belum ada satuan.</li>}
        {units.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-coffee-900">{row.name} ({row.symbol})</span>
            {canEdit && (
              <button
                type="button"
                disabled={busy}
                onClick={() => startEdit(row)}
                className="text-xs font-medium text-coffee-800 disabled:opacity-50"
              >
                Ubah
              </button>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function VendorForm({
  vendors,
  busy,
  canEdit,
  onCreate,
  onUpdate,
  onToggle,
}: {
  vendors: MasterCatalog['vendors']
  busy: boolean
  canEdit: boolean
  onCreate: (input: { name: string; contactPerson: string; phone: string; address: string }) => void
  onUpdate: (id: string, input: { name: string; contactPerson: string; phone: string; address: string }) => void
  onToggle: (id: string, isActive: boolean) => void
}) {
  const [name, setName] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const editingRow = vendors.find((row) => row.id === editingId) ?? null

  function reset() {
    setName('')
    setContactPerson('')
    setPhone('')
    setAddress('')
    setEditingId(null)
  }

  function startEdit(row: MasterCatalog['vendors'][number]) {
    setEditingId(row.id)
    setName(row.name)
    setContactPerson(row.contactPerson ?? '')
    setPhone(row.phone ?? '')
    setAddress(row.address ?? '')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (editingId) {
      onUpdate(editingId, { name, contactPerson, phone, address })
    } else {
      onCreate({ name, contactPerson, phone, address })
    }
    reset()
  }

  return (
    <Card title="Vendor" subtitle="Supplier yang muncul di penerimaan barang.">
      {canEdit && (
      <>
        {editingRow && (
          <p className="text-sm text-coffee-700 mb-3">
            Mengubah: {editingRow.name}{' '}
            <button type="button" onClick={reset} className="text-xs font-medium text-coffee-800 underline">
              Batal
            </button>
          </p>
        )}
        <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
          <Field label="Nama" value={name} onChange={setName} />
          <Field label="Kontak" value={contactPerson} onChange={setContactPerson} />
          <Field label="Telepon" value={phone} onChange={setPhone} />
          <Field label="Alamat" value={address} onChange={setAddress} />
          <div className="md:col-span-2">
            <SaveButton busy={busy} label={editingId ? 'Simpan perubahan' : 'Simpan'} />
          </div>
        </form>
      </>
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
            <span className="flex items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => startEdit(vendor)}
                className="text-xs font-medium text-coffee-800 disabled:opacity-50"
              >
                Ubah
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onToggle(vendor.id, !vendor.isActive)}
                className="text-xs font-medium text-coffee-800 disabled:opacity-50"
              >
                {vendor.isActive ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </span>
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
  isAdmin,
  onCreate,
  onCreateBasic,
  onUpdate,
  onUpdateBasic,
  onToggle,
}: {
  catalog: MasterCatalog
  busy: boolean
  canEdit: boolean
  isAdmin: boolean
  onCreate: (input: ItemInput) => void
  onCreateBasic: (input: ItemBasicInput) => void
  onUpdate: (id: string, input: ItemInput) => void
  onUpdateBasic: (id: string, input: ItemBasicInput) => void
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
  const [editingId, setEditingId] = useState<string | null>(null)

  const editingRow = catalog.items.find((row) => row.id === editingId) ?? null

  function reset() {
    setCode('')
    setName('')
    setCategoryId('')
    setBaseUnitId('')
    setMinStock('0')
    setCost('0')
    setLimit('')
    setFormError(null)
    setEditingId(null)
  }

  function startEdit(row: MasterCatalog['items'][number]) {
    setEditingId(row.id)
    setCode(row.code)
    setName(row.name)
    setCategoryId(row.categoryId)
    setBaseUnitId(row.baseUnitId)
    setMinStock(String(row.minStockAlert))
    setCost(String(row.defaultUnitCost))
    setLimit(row.monthlyUsageLimit == null ? '' : String(row.monthlyUsageLimit))
    setFormError(null)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const minStockAlert = parseAmount(minStock)
    if (minStockAlert == null || Number.isNaN(minStockAlert)) {
      setFormError('Stok minimum harus berupa angka.')
      return
    }
    const basic = {
      code,
      name,
      categoryId,
      baseUnitId,
      minStockAlert,
    }
    if (!isAdmin) {
      setFormError(null)
      if (editingId) {
        onUpdateBasic(editingId, basic)
      } else {
        onCreateBasic(basic)
      }
      reset()
      return
    }
    const defaultUnitCost = parseAmount(cost)
    const monthlyUsageLimit = limit.trim() ? parseAmount(limit) : null
    if (
      defaultUnitCost == null ||
      Number.isNaN(defaultUnitCost) ||
      Number.isNaN(monthlyUsageLimit)
    ) {
      setFormError('Harga acuan dan batas pemakaian harus berupa angka.')
      return
    }
    setFormError(null)
    const full = { ...basic, defaultUnitCost, monthlyUsageLimit }
    if (editingId) {
      onUpdate(editingId, full)
    } else {
      onCreate(full)
    }
    reset()
  }

  return (
    <Card
      title="Item"
      subtitle={
        isAdmin
          ? 'Butuh kategori dan satuan dasar. Batas pemakaian bulanan boleh dikosongkan.'
          : 'Butuh kategori dan satuan dasar. Harga acuan dan batas pemakaian hanya diubah Admin.'
      }
    >
      {canEdit && (
      <>
        {editingRow && (
          <p className="text-sm text-coffee-700 mb-3">
            Mengubah: {editingRow.code} · {editingRow.name}{' '}
            <button type="button" onClick={reset} className="text-xs font-medium text-coffee-800 underline">
              Batal
            </button>
          </p>
        )}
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
          {isAdmin && (
            <>
              <Field label="Harga acuan" value={cost} onChange={setCost} />
              <Field label="Batas pemakaian / bulan" value={limit} onChange={setLimit} />
            </>
          )}
          <div className="flex items-end">
            <SaveButton
              busy={busy || catalog.categories.length === 0 || catalog.units.length === 0}
              label={editingId ? 'Simpan perubahan' : 'Simpan'}
            />
          </div>
        </form>
      </>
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
            <span className="flex items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => startEdit(item)}
                className="text-xs font-medium text-coffee-800 disabled:opacity-50"
              >
                Ubah
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onToggle(item.id, !item.isActive)}
                className="text-xs font-medium text-coffee-800 disabled:opacity-50"
              >
                {item.isActive ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </span>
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
      {!canEdit && (
        <p className="text-sm text-coffee-700">
          Konversi satuan hanya diubah Admin (Finance). Barista tidak bisa mengubahnya.
        </p>
      )}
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

function SaveButton({ busy, label = 'Simpan' }: { busy: boolean; label?: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="px-4 py-2 rounded-lg bg-coffee-800 text-white text-sm font-medium disabled:opacity-50"
    >
      {label}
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
