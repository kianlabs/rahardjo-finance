import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ClipboardList, Loader2, X } from 'lucide-react'

import {
  createDraftStocktake,
  fetchStocktakeFormOptions,
  listStocktakes,
  postStocktake,
} from '../../lib/data/stocktake'
import type { StocktakeFormOptions, StocktakeSummary } from '../../lib/data/stocktake'
import { validateStocktakeInput } from '../../lib/warehouse/stocktakeSchema'

interface StocktakePanelProps {
  showCosts?: boolean
  onPosted?: () => void
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draf',
  POSTED: 'Diposting',
}

function todayIsoDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

function formatQty(value: string): string {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return value
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(parsed)
}

function statusClass(status: string): string {
  if (status === 'POSTED') return 'bg-emerald-50 text-emerald-800 border-emerald-200'
  return 'bg-white text-coffee-800 border-neutral-200'
}

export function StocktakePanel({ showCosts = false, onPosted }: StocktakePanelProps) {
  const canManage = true
  void showCosts
  const [rows, setRows] = useState<StocktakeSummary[]>([])
  const [options, setOptions] = useState<StocktakeFormOptions | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [postingId, setPostingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const reload = useCallback(() => {
    setLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      const listResult = await listStocktakes(!canManage)
      if (cancelled) return
      if (!listResult.error) setRows(listResult.data || [])
      setError(listResult.error)
      setLoading(false)
    }

    void loadData()
    return () => {
      cancelled = true
    }
  }, [canManage, reloadKey])

  async function openForm() {
    setError(null)
    setSuccess(null)
    setFormOpen(true)
    if (options) return
    const result = await fetchStocktakeFormOptions()
    if (result.error || !result.data) {
      setOptions(null)
      setFormOpen(false)
      setError(result.error || 'Gagal memuat form stok opname.')
      return
    }
    setOptions(result.data)
  }

  async function handlePost(stocktakeId: string) {
    setError(null)
    setSuccess(null)
    setPostingId(stocktakeId)
    const result = await postStocktake(stocktakeId)
    setPostingId(null)
    setConfirmId(null)
    if (!result.success) {
      setError(result.error || 'Gagal memposting stok opname.')
      return
    }
    setSuccess('Stok opname berhasil diposting. Selisih tercatat sebagai mutasi.')
    reload()
    onPosted?.()
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-coffee-950">Stok opname</h2>
          <p className="text-[11px] text-coffee-600">
            {canManage
              ? 'Hitung fisik di satu lokasi. Selisih diposting sebagai mutasi.'
              : 'Daftar stok opname yang sudah diposting. Pencatatan dilakukan admin.'}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => void openForm()}
            className="flex items-center gap-1.5 px-3 py-2 bg-coffee-950 hover:bg-coffee-900 text-cream-50 rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Catat stok opname</span>
          </button>
        )}
      </div>

      {success && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{success}</div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={reload} className="font-semibold text-red-700 cursor-pointer">
            Coba lagi
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-6 rounded-xl border border-neutral-200 bg-white text-center">
          <Loader2 className="w-5 h-5 mx-auto animate-spin text-coffee-800" />
        </div>
      ) : rows.length === 0 ? (
        <p className="text-xs text-coffee-600 px-1">
          {canManage ? 'Belum ada stok opname.' : 'Belum ada stok opname yang diposting.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-2xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-white text-coffee-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Tanggal</th>
                <th className="px-3 py-2 font-semibold">Lokasi</th>
                <th className="px-3 py-2 font-semibold">Alasan</th>
                <th className="px-3 py-2 font-semibold">Baris</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                {canManage && <th className="px-3 py-2 font-semibold text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isPosting = postingId === row.id
                const isConfirming = confirmId === row.id
                return (
                  <tr key={row.id} className="border-t border-neutral-200">
                    <td className="px-3 py-2 text-coffee-800">{formatDate(row.countedOn)}</td>
                    <td className="px-3 py-2 text-coffee-950 font-medium">{row.locationName}</td>
                    <td className="px-3 py-2 text-coffee-800 max-w-[220px] truncate">{row.reason}</td>
                    <td className="px-3 py-2 text-coffee-800">{row.lineCount} item</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex px-2 py-0.5 rounded-full border font-semibold ${statusClass(row.status)}`}>
                        {STATUS_LABEL[row.status] || row.status}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-3 py-2 text-right">
                        {row.status === 'DRAFT' && !isConfirming && (
                          <button
                            type="button"
                            onClick={() => setConfirmId(row.id)}
                            disabled={postingId !== null}
                            className="px-2.5 py-1 rounded-lg bg-coffee-950 text-cream-50 font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            Posting
                          </button>
                        )}
                        {row.status === 'DRAFT' && isConfirming && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handlePost(row.id)}
                              disabled={isPosting}
                              className="px-2.5 py-1 rounded-lg bg-coffee-950 text-cream-50 font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {isPosting ? 'Memposting...' : 'Ya, posting'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId(null)}
                              className="px-2.5 py-1 rounded-lg border border-neutral-200 text-coffee-700 font-semibold cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {canManage && formOpen && (
        <StocktakeForm
          options={options}
          onClose={() => setFormOpen(false)}
          onCreated={(message) => {
            setFormOpen(false)
            setSuccess(message)
            reload()
          }}
        />
      )}
    </section>
  )
}

interface StocktakeFormProps {
  options: StocktakeFormOptions | null
  onClose: () => void
  onCreated: (message: string) => void
}

function StocktakeForm({ options, onClose, onCreated }: StocktakeFormProps) {
  const [locationId, setLocationId] = useState('')
  const [countedOn, setCountedOn] = useState(todayIsoDate)
  const [reason, setReason] = useState('')
  const [counted, setCounted] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const lines = useMemo(
    () => (options?.balances || []).filter((balance) => balance.locationId === locationId),
    [options, locationId]
  )
  const negativeNames = useMemo(
    () => (options?.negativeStocks || []).filter((row) => row.locationId === locationId).map((row) => row.itemName),
    [options, locationId]
  )

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setErrorMessage(null)

    if (lines.length === 0) {
      setErrorMessage('Tidak ada item yang bisa dihitung di lokasi ini.')
      return
    }

    const missing = lines.find((line) => counted[line.itemId] === undefined || counted[line.itemId].trim() === '')
    if (missing) {
      setErrorMessage(`Isi hasil hitung untuk ${missing.itemName}.`)
      return
    }

    const payload = {
      locationId,
      countedOn,
      reason,
      lines: lines.map((line) => ({
        itemId: line.itemId,
        systemQty: line.systemQty,
        countedQty: Number(counted[line.itemId]),
      })),
    }
    const parsed = validateStocktakeInput(payload)
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || 'Data stok opname tidak valid.')
      return
    }

    setIsSubmitting(true)
    const result = await createDraftStocktake(payload)
    setIsSubmitting(false)
    if (!result.success) {
      setErrorMessage(result.error || 'Gagal menyimpan draf stok opname.')
      return
    }
    onCreated('Draf stok opname tersimpan. Posting untuk mencatat selisih sebagai mutasi.')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-xl border border-neutral-200">
        <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-coffee-950">Catat stok opname</h2>
            <p className="text-[11px] text-coffee-600">Hasil hitung menjadi stok setelah posting. Selisih nol tidak membuat mutasi. Draf yang sudah disimpan tidak bisa dihapus dari halaman ini.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-coffee-500 hover:text-coffee-800 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="p-5 space-y-4 text-xs">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!options ? (
            <div className="p-6 text-center">
              <Loader2 className="w-5 h-5 mx-auto animate-spin text-coffee-800" />
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-semibold text-coffee-800">Lokasi</span>
                  <select
                    value={locationId}
                    onChange={(event) => setLocationId(event.target.value)}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-coffee-950"
                  >
                    <option value="">Pilih lokasi</option>
                    {options.locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {location.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-coffee-800">Tanggal hitung</span>
                  <input
                    type="date"
                    value={countedOn}
                    onChange={(event) => setCountedOn(event.target.value)}
                    className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-coffee-950"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-coffee-800">Alasan</span>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Contoh: hitung fisik bersama gudang dan bar"
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-coffee-950"
                />
              </label>

              {locationId && negativeNames.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  Stok sistem sudah negatif untuk {negativeNames.join(', ')}. Kebijakan stok negatif belum ditetapkan, item itu tidak masuk hitungan.
                </div>
              )}

              {locationId && lines.length === 0 && (
                <p className="text-coffee-600">Tidak ada item yang bisa dihitung di lokasi ini.</p>
              )}

              {lines.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-neutral-200">
                  <table className="w-full text-left">
                    <thead className="bg-white text-coffee-600">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Item</th>
                        <th className="px-3 py-2 font-semibold text-right">Stok sistem</th>
                        <th className="px-3 py-2 font-semibold text-right">Hasil hitung</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((line) => (
                        <tr key={line.itemId} className="border-t border-neutral-200">
                          <td className="px-3 py-2">
                            <div className="font-medium text-coffee-950">{line.itemName}</div>
                            <div className="text-[10px] text-coffee-500">
                              {line.itemCode} · {line.baseUnit}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right text-coffee-800">{formatQty(line.systemQty)}</td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min="0"
                              step="0.001"
                              inputMode="decimal"
                              value={counted[line.itemId] ?? ''}
                              onChange={(event) =>
                                setCounted((current) => ({ ...current, [line.itemId]: event.target.value }))
                              }
                              className="w-28 rounded-lg border border-neutral-200 px-2 py-1 text-right text-coffee-950"
                              aria-label={`Hasil hitung ${line.itemName}`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 rounded-lg border border-neutral-200 text-coffee-700 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !locationId}
                  className="px-3 py-2 rounded-lg bg-coffee-950 text-cream-50 font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Menyimpan...' : 'Simpan draf'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  )
}
