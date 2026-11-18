import { useEffect, useState, type FormEvent } from 'react'

import { Card } from '../components/common/Card'
import {
  createPayment,
  createPurchase,
  listPurchaseOptions,
  listPurchases,
  updatePurchaseStatus,
  type NamedOption,
  type PurchaseRow,
} from '../lib/finance/api'
import { lineAmount } from '../lib/finance/calc'
import { formatQuantity, formatRupiah } from '../lib/finance/money'
import { paymentInputSchema, purchaseInputSchema, purchaseStatusSchema } from '../lib/finance/schema'
import { buttonClass, inputClass, secondaryButtonClass, todayIsoDate } from '../lib/finance/presentation'
import { EmptyList, Field, FormError } from '../lib/finance/ui'

interface LineDraft {
  itemId: string
  quantity: string
  unitPrice: string
}

const STATUS_LABEL = {
  DRAFT: 'Draf',
  ORDERED: 'Dipesan',
  CLOSED: 'Ditutup',
} as const

function blankLine(items: NamedOption[]): LineDraft {
  return { itemId: items[0]?.id ?? '', quantity: '', unitPrice: '' }
}

export function PurchasePage() {
  const [vendors, setVendors] = useState<NamedOption[]>([])
  const [items, setItems] = useState<NamedOption[]>([])
  const [purchases, setPurchases] = useState<PurchaseRow[]>([])
  const [vendorId, setVendorId] = useState('')
  const [purchasedOn, setPurchasedOn] = useState(todayIsoDate)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<LineDraft[]>([{ itemId: '', quantity: '', unitPrice: '' }])
  const [paymentDrafts, setPaymentDrafts] = useState<Record<string, { paidOn: string; amount: string; reference: string }>>({})
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      const [optionsResult, purchaseResult] = await Promise.all([listPurchaseOptions(), listPurchases()])
      if (cancelled) return
      const nextItems = optionsResult.data?.items ?? []
      setVendors(optionsResult.data?.vendors ?? [])
      setItems(nextItems)
      setPurchases(purchaseResult.data ?? [])
      setLines((current) => (current.some((line) => line.itemId) ? current : [blankLine(nextItems)]))
      setError(optionsResult.error || purchaseResult.error)
      setIsLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function paymentDraft(purchaseId: string) {
    return paymentDrafts[purchaseId] ?? { paidOn: todayIsoDate(), amount: '', reference: '' }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    const parsed = purchaseInputSchema.safeParse({
      vendorId,
      purchasedOn,
      notes,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        quantity: Number(line.quantity),
        unitPrice: Number(line.unitPrice),
      })),
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Pembelian tidak valid.')
      return
    }
    setIsSaving(true)
    const result = await createPurchase(parsed.data)
    setIsSaving(false)
    if (!result.success) {
      setError(result.error)
      return
    }
    setNotes('')
    setLines([blankLine(items)])
    setError(null)
    setReloadKey((value) => value + 1)
  }

  async function handleStatus(purchaseId: string, status: string) {
    const result = await updatePurchaseStatus(purchaseId, status)
    if (!result.success) {
      setError(result.error)
      return
    }
    setReloadKey((value) => value + 1)
  }

  async function handlePayment(event: FormEvent, purchaseId: string) {
    event.preventDefault()
    const draft = paymentDraft(purchaseId)
    const parsed = paymentInputSchema.safeParse({
      purchaseId,
      paidOn: draft.paidOn,
      amount: Number(draft.amount),
      reference: draft.reference,
    })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Pembayaran tidak valid.')
      return
    }
    const result = await createPayment(parsed.data)
    if (!result.success) {
      setError(result.error)
      return
    }
    setPaymentDrafts((current) => ({ ...current, [purchaseId]: { paidOn: todayIsoDate(), amount: '', reference: '' } }))
    setError(null)
    setReloadKey((value) => value + 1)
  }

  const missingMaster = !isLoading && (vendors.length === 0 || items.length === 0)

  return (
    <div className="space-y-6">
      <Card title="Catat pembelian" subtitle="Pesanan ke vendor. Jumlah ini bukan HPP dan tidak menambah stok.">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Vendor">
              <select value={vendorId} onChange={(event) => setVendorId(event.target.value)} className={inputClass}>
                <option value="">Pilih vendor</option>
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tanggal">
              <input type="date" value={purchasedOn} onChange={(event) => setPurchasedOn(event.target.value)} className={inputClass} />
            </Field>
          </div>
          {lines.map((line, index) => {
            const preview =
              Number(line.quantity) > 0 && Number(line.unitPrice) >= 0
                ? lineAmount(Number(line.quantity), Number(line.unitPrice))
                : null
            return (
              <div key={index} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                <Field label="Item">
                  <select
                    value={line.itemId}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, itemId: event.target.value } : entry,
                        ),
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">Pilih item</option>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Jumlah">
                  <input
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, quantity: event.target.value } : entry,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Harga satuan">
                  <input
                    inputMode="decimal"
                    value={line.unitPrice}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((entry, entryIndex) =>
                          entryIndex === index ? { ...entry, unitPrice: event.target.value } : entry,
                        ),
                      )
                    }
                    className={inputClass}
                  />
                </Field>
                <div className="flex items-center justify-between gap-2 text-xs text-coffee-700">
                  <span>{preview === null ? '—' : formatRupiah(preview)}</span>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      onClick={() => setLines((current) => current.filter((_, entryIndex) => entryIndex !== index))}
                    >
                      Hapus baris
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          <Field label="Catatan">
            <input value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondaryButtonClass} onClick={() => setLines((current) => [...current, blankLine(items)])}>
              Tambah baris
            </button>
            <button type="submit" className={buttonClass} disabled={isSaving || missingMaster}>
              Simpan draf
            </button>
          </div>
          {missingMaster && (
            <p className="text-xs text-coffee-600">Vendor aktif dan item aktif di master data diperlukan sebelum pembelian dicatat.</p>
          )}
          <FormError message={error} />
        </form>
      </Card>

      <Card title="Daftar pembelian" subtitle="Sisa tagihan ditampilkan nol jika pembayaran melebihi total. Lebih bayar dicatat terpisah.">
        {isLoading ? (
          <p className="text-xs text-coffee-600">Memuat pembelian...</p>
        ) : purchases.length === 0 ? (
          <EmptyList list="purchases" />
        ) : (
          <div className="space-y-4">
            {purchases.map((purchase) => {
              const draft = paymentDraft(purchase.id)
              return (
                <article key={purchase.id} className="rounded-lg border border-neutral-200 p-3 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-coffee-950">{purchase.vendorName}</h3>
                      <p className="text-xs text-coffee-600">{purchase.purchasedOn}</p>
                    </div>
                    <label className="text-xs text-coffee-700">
                      Status
                      <select
                        value={purchase.status}
                        onChange={(event) => handleStatus(purchase.id, event.target.value)}
                        className={`${inputClass} mt-1`}
                      >
                        {purchaseStatusSchema.options.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABEL[status]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <table className="w-full text-xs">
                    <tbody>
                      {purchase.lines.map((line) => (
                        <tr key={line.id} className="border-b border-neutral-200">
                          <td className="py-1">{line.itemName}</td>
                          <td className="py-1 text-right">{formatQuantity(line.quantity)}</td>
                          <td className="py-1 text-right">{formatRupiah(line.lineTotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-coffee-800">
                    Total {formatRupiah(purchase.lineTotal)} · Terbayar {formatRupiah(purchase.paidTotal)} · Sisa{' '}
                    {formatRupiah(purchase.outstanding)}
                    {purchase.overpaid > 0 ? ` · Lebih bayar ${formatRupiah(purchase.overpaid)}` : ''}
                  </p>
                  <form onSubmit={(event) => handlePayment(event, purchase.id)} className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                    <Field label="Tanggal bayar">
                      <input
                        type="date"
                        value={draft.paidOn}
                        onChange={(event) =>
                          setPaymentDrafts((current) => ({
                            ...current,
                            [purchase.id]: { ...draft, paidOn: event.target.value },
                          }))
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Jumlah bayar">
                      <input
                        inputMode="decimal"
                        value={draft.amount}
                        onChange={(event) =>
                          setPaymentDrafts((current) => ({
                            ...current,
                            [purchase.id]: { ...draft, amount: event.target.value },
                          }))
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Referensi">
                      <input
                        value={draft.reference}
                        onChange={(event) =>
                          setPaymentDrafts((current) => ({
                            ...current,
                            [purchase.id]: { ...draft, reference: event.target.value },
                          }))
                        }
                        className={inputClass}
                      />
                    </Field>
                    <button type="submit" className={buttonClass}>
                      Catat pembayaran
                    </button>
                  </form>
                </article>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
