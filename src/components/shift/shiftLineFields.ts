import type { ShiftLineInput } from '@/lib/shift/calc'

export type ShiftLineChangeHandler = (itemId: string, field: keyof ShiftLineInput, value: number | string) => void

export type NumericField = 'incoming_1_qty' | 'sold_qty' | 'calibration_qty' | 'waste_qty'

export interface NumericFieldDef {
  field: NumericField
  label: string
  hint: string
}

// Order follows the closing formula: opening + incoming − sold − calibration − waste.
export const NUMERIC_FIELDS: NumericFieldDef[] = [
  { field: 'incoming_1_qty', label: 'Masuk', hint: 'Barang masuk shift ini' },
  { field: 'sold_qty', label: 'Terjual', hint: 'Pemakaian untuk penjualan' },
  { field: 'calibration_qty', label: 'Kalibrasi', hint: 'Opsional · bukan penjualan' },
  { field: 'waste_qty', label: 'Rusak/Kedaluwarsa', hint: 'Opsional · wajib alasan' },
]

export const WASTE_REASONS = [
  'Rusak',
  'Kedaluwarsa',
  'Tumpah',
  'Hilang',
]

// Radix Select cannot use value="", so "custom reason" gets a sentinel.
export const OTHER_REASON = '__other__'

export function parseQty(raw: string): number {
  if (raw === '') return 0
  const val = parseFloat(raw)
  return Number.isNaN(val) ? 0 : val
}

export function isWasteReasonMissing(line: ShiftLineInput): boolean {
  return line.waste_qty > 0 && !(line.waste_reason || '').trim()
}
