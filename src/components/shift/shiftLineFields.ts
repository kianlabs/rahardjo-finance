import type { ShiftLineInput } from '@/lib/shift/calc'

export type ShiftLineChangeHandler = (itemId: string, field: keyof ShiftLineInput, value: number | string) => void

export type NumericField = 'incoming_1_qty' | 'incoming_2_qty' | 'sold_qty' | 'calibration_qty' | 'waste_qty'

export interface NumericFieldDef {
  field: NumericField
  label: string
  hint: string
}

// Order follows the closing formula: opening + incoming 1 + incoming 2 − sold − calibration − waste.
export const NUMERIC_FIELDS: NumericFieldDef[] = [
  { field: 'incoming_1_qty', label: 'Masuk 1', hint: 'Ambil dari gudang' },
  { field: 'incoming_2_qty', label: 'Masuk 2', hint: 'Ambil dari gudang' },
  { field: 'sold_qty', label: 'Terjual', hint: 'Pemakaian untuk penjualan' },
  { field: 'calibration_qty', label: 'Kalibrasi', hint: 'Bukan penjualan' },
  { field: 'waste_qty', label: 'Rusak/Kedaluwarsa', hint: 'Wajib isi alasan' },
]

export const WASTE_REASONS = [
  'Susu basi / kedaluwarsa',
  'Tumpah saat racik',
  'Salah buat pesanan',
  'Kalibrasi rasa gagal',
  'Kemasan bocor / rusak',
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
