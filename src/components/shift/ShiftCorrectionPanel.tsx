import { useEffect, useMemo, useState } from 'react'
import { Loader2, Save } from 'lucide-react'
import { correctShiftReport } from '../../lib/data/shiftCorrections'
import { calcClosing, type ShiftLineInput } from '../../lib/shift/calc'
import { validateCorrection } from '../../lib/shift/correctionSchema'
import { ShiftNotes } from './ShiftNotes'
import { ShiftTable } from './ShiftTable'

interface ShiftCorrectionPanelProps {
  reportId: string
  lines: ShiftLineInput[]
  notes: string
  onCorrected: () => void
}

export function ShiftCorrectionPanel({ reportId, lines, notes, onCorrected }: ShiftCorrectionPanelProps) {
  const sourceKey = useMemo(
    () =>
      JSON.stringify({
        reportId,
        notes,
        lines: lines.map((line) => ({
          item_id: line.item_id,
          opening_qty: line.opening_qty,
          incoming_1_qty: line.incoming_1_qty,
          incoming_2_qty: line.incoming_2_qty,
          sold_qty: line.sold_qty,
          calibration_qty: line.calibration_qty,
          waste_qty: line.waste_qty,
          waste_reason: line.waste_reason ?? '',
          closing_qty: line.closing_qty,
        })),
      }),
    [reportId, notes, lines]
  )
  const [draftLines, setDraftLines] = useState<ShiftLineInput[]>(() => lines.map((line) => ({ ...line })))
  const [draftNotes, setDraftNotes] = useState(notes)
  const [reason, setReason] = useState('')
  const [errorsByItem, setErrorsByItem] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    setDraftLines(lines.map((line) => ({ ...line })))
    setDraftNotes(notes)
    setReason('')
    setErrorsByItem({})
    setError(null)
  }, [sourceKey, lines, notes])

  const handleLineChange = (itemId: string, field: keyof ShiftLineInput, value: number | string) => {
    setSuccess(null)
    setDraftLines((prev) =>
      prev.map((line) => {
        if (line.item_id !== itemId) return line
        const updated = { ...line, [field]: value }
        if (field !== 'waste_reason') updated.closing_qty = calcClosing(updated)
        return updated
      })
    )
  }

  const handleSubmit = async () => {
    setError(null)
    setSuccess(null)
    const validation = validateCorrection({ reportId, reason, notes: draftNotes, lines: draftLines })
    if (!validation.isValid) {
      setErrorsByItem(validation.errorsByItem)
      setError(validation.error ?? 'Koreksi tidak valid')
      return
    }
    setErrorsByItem({})
    setIsSaving(true)
    const res = await correctShiftReport({ reportId, reason, notes: draftNotes, lines: draftLines })
    setIsSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    setSuccess('Koreksi tersimpan. Nilai sebelumnya tetap ada di riwayat koreksi.')
    onCorrected()
  }

  return (
    <section className="space-y-4 rounded-xl border border-coffee-300 bg-white p-4">
      <div>
        <h3 className="text-sm font-semibold text-coffee-950">Koreksi laporan yang sudah disubmit</h3>
        <p className="mt-1 text-xs text-coffee-700">
          Nilai yang sekarang tercatat tetap disimpan. Koreksi menulis nilai baru dan alasan, tanpa menimpa data lama secara diam-diam. Omzet tidak diubah.
        </p>
      </div>

      {error && <p className="text-xs font-medium text-red-700">{error}</p>}
      {success && <p className="text-xs font-medium text-emerald-800">{success}</p>}

      <ShiftTable lines={draftLines} isReadOnly={false} errorsByItem={errorsByItem} onChangeLine={handleLineChange} />
      <ShiftNotes notes={draftNotes} onChangeNotes={setDraftNotes} isReadOnly={false} inputId="shift-correction-notes" />

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="shift-correction-reason" className="text-xs font-semibold text-coffee-950">
            Alasan koreksi (wajib)
          </label>
          <span className={`font-mono text-[11px] ${reason.trim().length > 500 ? 'font-bold text-red-600' : 'text-coffee-600'}`}>
            {reason.trim().length} / 500 karakter
          </span>
        </div>
        <textarea
          id="shift-correction-reason"
          rows={3}
          required
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
            setSuccess(null)
          }}
          placeholder="Tuliskan kesalahan yang diperbaiki, misalnya salah hitung atau salah ketik catatan."
          className="w-full rounded-lg border border-neutral-200 bg-white p-3 text-sm text-coffee-950 placeholder:text-coffee-600/50 focus:outline-none focus:ring-1 focus:ring-coffee-700"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={isSaving || reason.trim().length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-coffee-800 px-4 py-2 text-sm font-semibold text-cream-50 hover:bg-coffee-950 disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Simpan Koreksi
        </button>
      </div>
    </section>
  )
}
