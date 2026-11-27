import { describe, expect, it } from 'vitest'
import { calcClosing } from './calc'
import {
  canEditShiftOpening,
  getOpeningLockHint,
  getTodayJakartaDateString,
  isMonthStartDate,
} from './openingRules'

describe('openingRules (aturan Open awal bulan Fase 4)', () => {
  it('mengenali tanggal 1 sebagai awal bulan', () => {
    expect(isMonthStartDate('2026-11-01')).toBe(true)
    expect(isMonthStartDate('2026-12-01')).toBe(true)
    expect(isMonthStartDate('2026-11-02')).toBe(false)
    expect(isMonthStartDate('2026-11-30')).toBe(false)
    expect(isMonthStartDate('invalid')).toBe(false)
  })

  it('hanya mengizinkan edit Open pada tanggal 1 Shift 1, lalu mengunci setelahnya', () => {
    expect(canEditShiftOpening({ reportDate: '2026-11-01', shiftCode: 'SHIFT_1' })).toBe(true)
    expect(canEditShiftOpening({ reportDate: '2026-11-01', shiftCode: 'SHIFT_2' })).toBe(false)
    expect(canEditShiftOpening({ reportDate: '2026-11-02', shiftCode: 'SHIFT_1' })).toBe(false)
    expect(canEditShiftOpening({ reportDate: '2026-11-02', shiftCode: 'SHIFT_2' })).toBe(false)
    expect(canEditShiftOpening({ reportDate: '2026-11-27', shiftCode: 'SHIFT_1' })).toBe(false)
  })

  it('mengizinkan Admin mengoreksi Open pada shift mana pun lewat panel koreksi', () => {
    expect(canEditShiftOpening({ reportDate: '2026-11-01', shiftCode: 'SHIFT_2', isCorrection: true })).toBe(true)
    expect(canEditShiftOpening({ reportDate: '2026-11-15', shiftCode: 'SHIFT_1', isCorrection: true })).toBe(true)
  })

  it('menghasilkan petunjuk kunci Open yang sesuai konteks', () => {
    expect(getOpeningLockHint({ reportDate: '2026-11-01', shiftCode: 'SHIFT_1' })).toBe('Input awal bulan')
    expect(getOpeningLockHint({ reportDate: '2026-11-01', shiftCode: 'SHIFT_2' })).toBe('Otomatis dari Close Shift 1')
    expect(getOpeningLockHint({ reportDate: '2026-11-02', shiftCode: 'SHIFT_1' })).toBe('Terkunci setelah awal bulan')
    expect(getOpeningLockHint({ reportDate: '2026-11-02', shiftCode: 'SHIFT_2', isCorrection: true })).toBe(
      'Dapat dikoreksi Admin',
    )
  })

  it('memformat tanggal hari ini dalam timezone Asia/Jakarta (WIB)', () => {
    // 2026-11-01 18:00:00Z = 2026-11-02 01:00:00 WIB
    const utcLate = new Date('2026-11-01T18:00:00.000Z')
    expect(getTodayJakartaDateString(utcLate)).toBe('2026-11-02')
  })

  it('menghitung rumus Close Beans Espresso 1 Nov: 700 + 1000 - 266 = 1434', () => {
    const closing = calcClosing({
      opening_qty: 700,
      incoming_1_qty: 1000,
      incoming_2_qty: 0,
      sold_qty: 266,
      calibration_qty: 0,
      waste_qty: 0,
    })
    expect(closing).toBe(1434)
  })
})
