import type { ShiftCode } from './types'

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Mengembalikan tanggal hari ini (YYYY-MM-DD) dalam zona waktu Asia/Jakarta (WIB). */
export function getTodayJakartaDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

/** True jika tanggal adalah hari pertama di bulan tersebut (YYYY-MM-01). */
export function isMonthStartDate(reportDate: string): boolean {
  if (!ISO_DATE_RE.test(reportDate)) return false
  return reportDate.endsWith('-01')
}

/**
 * Aturan bisnis Fase 4 (Keputusan 27 Nov 2026):
 * - Stok Awal (Open) hanya bisa diinput di awal bulan (tanggal 1, Shift 1).
 * - Setelah itu Open terkunci sampai awal bulan berikutnya (Shift 2 otomatis dari Close Shift 1,
 *   hari ke-2 dst otomatis dari Close shift sebelumnya).
 * - Admin tetap dapat mengoreksi Open melalui alur koreksi resmi (dengan jejak audit).
 */
export function canEditShiftOpening(params: {
  reportDate: string
  shiftCode?: ShiftCode | null
  isCorrection?: boolean
}): boolean {
  if (params.isCorrection) return true
  if (!isMonthStartDate(params.reportDate)) return false
  return params.shiftCode === 'SHIFT_1'
}

export function getOpeningLockHint(params: {
  reportDate: string
  shiftCode?: ShiftCode | null
  isCorrection?: boolean
}): string {
  if (params.isCorrection) return 'Dapat dikoreksi Admin'
  if (canEditShiftOpening(params)) return 'Input awal bulan'
  if (params.shiftCode === 'SHIFT_2') return 'Otomatis dari Close Shift 1'
  return 'Terkunci setelah awal bulan'
}
