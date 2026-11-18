import type { ChangeEvent } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Coffee, Lock } from 'lucide-react'
import type { ShiftLineInput } from '../../lib/shift/calc'

export interface ShiftTableRowProps {
  line: ShiftLineInput
  isReadOnly: boolean
  error?: string
  onChange: (itemId: string, field: keyof ShiftLineInput, value: number | string) => void
}

type NumericField = 'incoming_1_qty' | 'incoming_2_qty' | 'sold_qty' | 'calibration_qty' | 'waste_qty'

const NUMERIC_INPUTS: { field: NumericField; label: string; placeholder: string; isCal?: boolean }[] = [
  { field: 'incoming_1_qty', label: 'Tambahan 1', placeholder: '0' },
  { field: 'incoming_2_qty', label: 'Tambahan 2', placeholder: '0' },
  { field: 'sold_qty', label: 'Pemakaian Terjual', placeholder: '0' },
  { field: 'calibration_qty', label: 'Kalibrasi Kopi', placeholder: '0', isCal: true },
  { field: 'waste_qty', label: 'Tumpah/Basi', placeholder: '0' },
]

const QUICK_WASTE_REASONS = [
  'Tumpah saat racik',
  'Susu basi / kedaluwarsa',
  'Kalibrasi rasa gagal',
  'Salah buat pesanan',
  'Kemasan bocor / rusak',
]

export function ShiftTableRow({ line, isReadOnly, error, onChange }: ShiftTableRowProps) {
  const isNegative = line.closing_qty < 0
  const isWasteMissing = line.waste_qty > 0 && !(line.waste_reason || '').trim()

  const handleNumChange = (field: NumericField) => (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    if (raw === '') {
      onChange(line.item_id, field, 0)
      return
    }
    const val = parseFloat(raw)
    onChange(line.item_id, field, Number.isNaN(val) ? 0 : val)
  }

  const handleReasonChange = (val: string) => {
    onChange(line.item_id, 'waste_reason', val)
  }

  return (
    <tr
      className={`border-b border-cream-200 transition-colors group ${
        error ? 'bg-red-50/60' : 'hover:bg-cream-100/50'
      }`}
    >
      {/* 1. STICKY ITEM COLUMN (Crucial for mobile/tablet horizontal scroll) */}
      <td className="sticky left-0 z-10 bg-white group-hover:bg-cream-50/90 py-3 px-3.5 border-r border-cream-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] min-w-[170px] max-w-[210px]">
        <div className="font-bold text-coffee-950 text-xs sm:text-sm leading-snug">
          {line.item_name || line.item_code}
        </div>
        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
          <span className="text-[10px] font-mono text-coffee-600 bg-cream-100 px-1.5 py-0.5 rounded">
            {line.item_code}
          </span>
          <span className="text-[10px] font-bold text-coffee-800 bg-cream-200/80 px-2 py-0.5 rounded-full">
            {line.unit_symbol || '-'}
          </span>
        </div>
        {error && (
          <p className="text-[11px] text-red-600 mt-1 font-semibold flex items-center gap-1">
            <AlertCircle className="w-3 h-3 shrink-0" />
            {error}
          </p>
        )}
      </td>

      {/* 2. SISA SHIFT LALU (Readonly/Disabled as requested by Coordinator audit) */}
      <td className="py-2.5 px-2.5 text-right whitespace-nowrap bg-cream-50/40">
        <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cream-100 text-coffee-800 border border-cream-200 text-xs font-semibold">
          <Lock className="w-3 h-3 text-coffee-500" />
          <span>{line.opening_qty}</span>
        </div>
      </td>

      {/* 3. NUMERIC INPUTS: Tambahan 1, Tambahan 2, Terjual, Kalibrasi, Waste */}
      {NUMERIC_INPUTS.map(({ field, isCal }) => {
        const val = line[field]
        return (
          <td key={field} className="py-2.5 px-2 text-right">
            <div className="relative inline-block">
              {isCal && (
                <Coffee className="w-3 h-3 text-coffee-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                disabled={isReadOnly}
                value={val === 0 ? '' : val}
                placeholder="0"
                onChange={handleNumChange(field)}
                className={`w-24 text-right text-xs sm:text-sm font-semibold px-2.5 py-2 min-h-[40px] rounded-lg border transition-all ${
                  isCal ? 'pl-6' : ''
                } ${
                  val > 0
                    ? 'border-coffee-400 bg-white text-coffee-950 font-bold'
                    : 'border-cream-300 bg-cream-50/50 text-coffee-900'
                } focus:outline-none focus:bg-white focus:ring-2 focus:ring-coffee-700 disabled:bg-cream-100/70 disabled:text-coffee-500 disabled:cursor-not-allowed`}
              />
            </div>
          </td>
        )
      })}

      {/* 4. ALASAN WASTE / TUMPAH (with easy quick preset options) */}
      <td className="py-2.5 px-2 min-w-[220px]">
        <div className="space-y-1">
          <input
            type="text"
            disabled={isReadOnly || line.waste_qty <= 0}
            value={line.waste_reason || ''}
            placeholder={
              line.waste_qty > 0 ? 'Wajib isi alasan tumpah/basi' : 'Tidak ada bahan terbuang'
            }
            maxLength={200}
            onChange={(e) => handleReasonChange(e.target.value)}
            className={`w-full text-xs px-2.5 py-1.5 rounded-lg border transition-all ${
              isWasteMissing
                ? 'border-red-400 bg-red-50 text-red-950 placeholder:text-red-400 focus:ring-2 focus:ring-red-500'
                : 'border-cream-300 bg-white text-coffee-950 placeholder:text-coffee-400 focus:ring-2 focus:ring-coffee-700'
            } disabled:bg-cream-100/60 disabled:text-coffee-500 disabled:placeholder:text-coffee-400`}
          />

          {!isReadOnly && line.waste_qty > 0 && (
            <div className="flex items-center gap-1 flex-wrap pt-0.5">
              {QUICK_WASTE_REASONS.slice(0, 3).map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => handleReasonChange(reason)}
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium transition-colors ${
                    line.waste_reason === reason
                      ? 'bg-coffee-800 text-cream-50'
                      : 'bg-cream-100 text-coffee-700 hover:bg-cream-200'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
          )}
        </div>
      </td>

      {/* 5. SISA FISIK DI BAR (High-contrast green/red badge as instructed) */}
      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
        <span
          className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded-xl font-extrabold shadow-2xs ${
            isNegative
              ? 'bg-red-600 text-white animate-pulse'
              : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
          }`}
        >
          {isNegative ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{line.closing_qty}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>{line.closing_qty}</span>
            </>
          )}
        </span>
      </td>
    </tr>
  )
}
