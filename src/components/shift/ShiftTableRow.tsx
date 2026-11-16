import type { ChangeEvent } from 'react'
import type { ShiftLineInput } from '../../lib/shift/calc'

interface ShiftTableRowProps {
  line: ShiftLineInput
  isReadOnly: boolean
  error?: string
  onChange: (itemId: string, field: keyof ShiftLineInput, value: number | string) => void
}

type NumericField = 'opening_qty' | 'incoming_1_qty' | 'incoming_2_qty' | 'sold_qty' | 'calibration_qty' | 'waste_qty'

const FIELDS: { field: NumericField; label: string }[] = [
  { field: 'opening_qty', label: 'Awal' },
  { field: 'incoming_1_qty', label: 'Masuk 1' },
  { field: 'incoming_2_qty', label: 'Masuk 2' },
  { field: 'sold_qty', label: 'Terjual' },
  { field: 'calibration_qty', label: 'Kalibrasi' },
  { field: 'waste_qty', label: 'Rusak' },
]

export function ShiftTableRow({ line, isReadOnly, error, onChange }: ShiftTableRowProps) {
  const isNegative = line.closing_qty < 0
  const isWasteMissing = line.waste_qty > 0 && !(line.waste_reason || '').trim()

  const handleNumChange = (field: NumericField) => (e: ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value)
    onChange(line.item_id, field, Number.isNaN(val) ? 0 : val)
  }

  const handleReasonChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(line.item_id, 'waste_reason', e.target.value)
  }

  return (
    <tr className={`border-b border-cream-200 transition-colors ${error ? 'bg-red-50/50' : 'hover:bg-cream-100/50'}`}>
      <td className="py-2.5 px-3">
        <div className="font-medium text-coffee-950 text-sm">{line.item_name || line.item_code}</div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[11px] text-coffee-600 font-mono">{line.item_code}</span>
          <span className="text-[10px] bg-cream-200 text-coffee-800 px-1.5 py-0.2 rounded font-medium">
            {line.unit_symbol || '-'}
          </span>
        </div>
        {error && <p className="text-[11px] text-red-600 mt-1 font-medium">{error}</p>}
      </td>

      {FIELDS.map(({ field }) => (
        <td key={field} className="py-2 px-2 text-right">
          <input
            type="number"
            step="any"
            min="0"
            disabled={isReadOnly}
            value={line[field] === 0 ? '' : line[field]}
            placeholder="0"
            onChange={handleNumChange(field)}
            className="w-18 text-right text-xs px-2 py-1.5 rounded border border-cream-300 bg-white text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-600"
          />
        </td>
      ))}

      <td className="py-2 px-2">
        <input
          type="text"
          disabled={isReadOnly}
          value={line.waste_reason || ''}
          placeholder="Alasan rusak/kedaluwarsa"
          maxLength={200}
          onChange={handleReasonChange}
          className={`w-44 text-xs px-2 py-1.5 rounded border ${
            isWasteMissing ? 'border-red-400 bg-red-50/70' : 'border-cream-300 bg-white'
          } text-coffee-950 placeholder:text-coffee-600/50 focus:outline-none focus:ring-1 focus:ring-coffee-700 disabled:bg-cream-100 disabled:text-coffee-600`}
        />
      </td>

      <td className="py-2 px-3 text-right">
        <span
          className={`inline-block px-2.5 py-1 text-xs rounded font-bold ${
            isNegative ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-cream-200/70 text-coffee-950'
          }`}
        >
          {line.closing_qty}
        </span>
      </td>
    </tr>
  )
}
