export type ShiftCode = 'SHIFT_1' | 'SHIFT_2'
export type ShiftReportStatus = 'DRAFT' | 'SUBMITTED' | 'LOCKED'

export interface ShiftRow {
  id: string
  code: ShiftCode
  name: string
  start_time: string
  end_time: string
}

export interface ShiftReportRow {
  id: string
  report_date: string
  shift_id: string
  incharge_id: string
  status: ShiftReportStatus
  submitted_at: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface ShiftReportLineRow {
  id: string
  shift_report_id: string
  item_id: string
  opening_qty: number
  incoming_1_qty: number
  incoming_2_qty: number
  sold_qty: number
  calibration_qty: number
  waste_qty: number
  waste_reason: string | null
  closing_qty: number
  closing_calculated?: number
}

export interface ActiveItemWithUnit {
  id: string
  code: string
  name: string
  base_unit_id: string
  unit_symbol: string
  category_name?: string
}

export interface CalcLineInput {
  opening_qty: number
  incoming_1_qty: number
  incoming_2_qty: number
  sold_qty: number
  calibration_qty: number
  waste_qty: number
}

export interface ShiftLineInput extends CalcLineInput {
  id?: string
  shift_report_id?: string
  item_id: string
  item_code?: string
  item_name?: string
  category_name?: string
  unit_symbol?: string
  waste_reason?: string | null
  closing_qty: number
}

export interface LineValidationResult {
  isValid: boolean
  errorsByItem: Record<string, string>
  generalError?: string
}
