import type { ChangeEvent } from 'react'

interface ShiftNotesProps {
  notes: string
  onChangeNotes: (notes: string) => void
  isReadOnly: boolean
  error?: string
}

export function ShiftNotes({ notes, onChangeNotes, isReadOnly, error }: ShiftNotesProps) {
  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    onChangeNotes(e.target.value)
  }

  return (
    <div className="bg-cream-50 p-4 rounded-xl border border-cream-200">
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor="shift-notes" className="text-xs font-semibold text-coffee-950">
          Catatan Operasional Shift
        </label>
        <span
          className={`text-[11px] font-mono ${
            notes.length > 500 ? 'text-red-600 font-bold' : 'text-coffee-600'
          }`}
        >
          {notes.length} / 500 karakter
        </span>
      </div>
      <textarea
        id="shift-notes"
        rows={3}
        disabled={isReadOnly}
        value={notes}
        onChange={handleChange}
        placeholder="Tuliskan catatan kejadian shift, alasan barang rusak/kedaluwarsa, atau catatan transaksi kas di sini..."
        className="w-full text-sm p-3 rounded-lg border border-cream-300 bg-white text-coffee-950 placeholder:text-coffee-600/50 focus:outline-none focus:ring-1 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-600"
      />
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  )
}
