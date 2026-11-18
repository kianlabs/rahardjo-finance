import { useState } from 'react'
import { AlertCircle, Plus, Trash2, X } from 'lucide-react'

import { createDraftReceipt } from '../../lib/data/receipts'
import type { ReceiptFormOptions, ReceiptUnitOption } from '../../lib/data/receipts'
import { validateReceiptInput } from '../../lib/warehouse/receiptSchema'

interface ReceiptLineDraft {
  itemId: string
  unitId: string
  quantity: string
}

interface ReceiptFormProps {
  options: ReceiptFormOptions
  onClose: () => void
  onCreated: (message: string) => void
}

function todayIsoDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function unitsForItem(options: ReceiptFormOptions, itemId: string): ReceiptUnitOption[] {
  const item = options.items.find((candidate) => candidate.id === itemId)
  if (!item) return []
  const extra = new Set(
    options.conversions.filter((conversion) => conversion.itemId === itemId).map((conversion) => conversion.fromUnitId)
  )
  return options.units.filter((unit) => unit.id === item.baseUnitId || extra.has(unit.id))
}

function blankLine(options: ReceiptFormOptions): ReceiptLineDraft {
  const item = options.items[0]
  return {
    itemId: item?.id ?? '',
    unitId: item?.baseUnitId ?? '',
    quantity: '',
  }
}

export function ReceiptForm({ options, onClose, onCreated }: ReceiptFormProps) {
  const [vendorId, setVendorId] = useState('')
  const [receivedDate, setReceivedDate] = useState(todayIsoDate)
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<ReceiptLineDraft[]>([blankLine(options)])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  function updateLine(index: number, patch: Partial<ReceiptLineDraft>) {
    setLines((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErrorMessage(null)

    const payload = {
      vendorId,
      receivedDate,
      invoiceNumber,
      notes,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        unitId: line.unitId,
        quantity: Number(line.quantity),
      })),
    }
    const parsed = validateReceiptInput(payload)
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || 'Data penerimaan tidak valid.')
      return
    }

    setIsSubmitting(true)
    const result = await createDraftReceipt(payload)
    setIsSubmitting(false)

    if (!result.success) {
      setErrorMessage(result.error || 'Gagal menyimpan draf penerimaan.')
      return
    }

    const label = result.receiptNumber ? `Draf ${result.receiptNumber}` : 'Draf'
    onCreated(`${label} tersimpan. Posting untuk menambah stok gudang.`)
  }

  const missingMaster = options.vendors.length === 0 || options.items.length === 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-xl border border-neutral-200">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-coffee-950">Penerimaan barang</h2>
            <p className="text-[11px] text-coffee-600">Draf masuk ke Gudang Utama. Stok bertambah setelah posting.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-coffee-500 hover:text-coffee-800 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {missingMaster && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
              {options.vendors.length === 0
                ? 'Belum ada vendor aktif.'
                : 'Belum ada item aktif.'}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="receipt-vendor" className="block font-medium text-coffee-800 mb-1">
                Vendor
              </label>
              <select
                id="receipt-vendor"
                value={vendorId}
                onChange={(event) => setVendorId(event.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
              >
                <option value="">Pilih vendor</option>
                {options.vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="receipt-date" className="block font-medium text-coffee-800 mb-1">
                Tanggal terima
              </label>
              <input
                id="receipt-date"
                type="date"
                value={receivedDate}
                onChange={(event) => setReceivedDate(event.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
              />
            </div>
            <div>
              <label htmlFor="receipt-invoice" className="block font-medium text-coffee-800 mb-1">
                Nomor faktur (opsional)
              </label>
              <input
                id="receipt-invoice"
                type="text"
                maxLength={100}
                value={invoiceNumber}
                onChange={(event) => setInvoiceNumber(event.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
              />
            </div>
            <div>
              <label htmlFor="receipt-notes" className="block font-medium text-coffee-800 mb-1">
                Catatan (opsional)
              </label>
              <input
                id="receipt-notes"
                type="text"
                maxLength={200}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={isSubmitting}
                className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-medium text-coffee-800">Rincian barang</p>
              <button
                type="button"
                onClick={() => setLines((current) => [...current, blankLine(options)])}
                disabled={isSubmitting || options.items.length === 0}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-neutral-200 text-coffee-800 font-semibold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah baris
              </button>
            </div>

            {lines.map((line, index) => {
              const unitChoices = unitsForItem(options, line.itemId)
              return (
                <div key={index} className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-5">
                    <label htmlFor={`receipt-item-${index}`} className="block font-medium text-coffee-800 mb-1">
                      Item
                    </label>
                    <select
                      id={`receipt-item-${index}`}
                      value={line.itemId}
                      onChange={(event) => {
                        const itemId = event.target.value
                        const item = options.items.find((candidate) => candidate.id === itemId)
                        updateLine(index, { itemId, unitId: item?.baseUnitId ?? '' })
                      }}
                      disabled={isSubmitting}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
                    >
                      {options.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          [{item.code}] {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <label htmlFor={`receipt-unit-${index}`} className="block font-medium text-coffee-800 mb-1">
                      Satuan
                    </label>
                    <select
                      id={`receipt-unit-${index}`}
                      value={line.unitId}
                      onChange={(event) => updateLine(index, { unitId: event.target.value })}
                      disabled={isSubmitting}
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
                    >
                      {unitChoices.map((unit) => (
                        <option key={unit.id} value={unit.id}>
                          {unit.symbol} — {unit.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <label htmlFor={`receipt-qty-${index}`} className="block font-medium text-coffee-800 mb-1">
                      Jumlah
                    </label>
                    <input
                      id={`receipt-qty-${index}`}
                      type="number"
                      step="any"
                      min="0"
                      value={line.quantity}
                      onChange={(event) => updateLine(index, { quantity: event.target.value })}
                      disabled={isSubmitting}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-800"
                    />
                  </div>
                  <div className="col-span-1">
                    <button
                      type="button"
                      onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
                      disabled={isSubmitting || lines.length === 1}
                      className="p-2 rounded-lg text-coffee-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                      aria-label="Hapus baris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
            <p className="text-[10px] text-coffee-500">Maksimal 3 angka desimal. Satuan mengikuti master konversi item.</p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3 py-2 rounded-lg border border-neutral-200 text-coffee-700 font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || missingMaster}
              className="px-3 py-2 rounded-lg bg-coffee-950 text-cream-50 font-semibold disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan draf'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
