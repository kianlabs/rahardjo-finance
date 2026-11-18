import { describe, expect, it } from 'vitest'
import {
  formatDateIndonesian,
  formatMonthIndonesian,
  getCurrentYearMonth,
  getMonthDateRange,
  getPreviousYearMonth,
} from './dateUtils'

describe('dateUtils', () => {
  it('formats current year-month correctly', () => {
    const fixedDate = new Date(2026, 10, 16) // Nov 16, 2026
    expect(getCurrentYearMonth(fixedDate)).toBe('2026-11')
  })

  it('calculates regular month range (e.g. May)', () => {
    const range = getMonthDateRange('2026-05')
    expect(range.startDate).toBe('2026-05-01')
    expect(range.endDateExclusive).toBe('2026-06-01')
  })

  it('calculates month boundary for January (Jan 31 vs Feb 1)', () => {
    const range = getMonthDateRange('2026-01')
    expect(range.startDate).toBe('2026-01-01')
    expect(range.endDateExclusive).toBe('2026-02-01')
  })

  it('calculates December to January year turnover boundary', () => {
    const range = getMonthDateRange('2026-12')
    expect(range.startDate).toBe('2026-12-01')
    expect(range.endDateExclusive).toBe('2027-01-01')
  })

  it('calculates February range in leap year', () => {
    const range = getMonthDateRange('2024-02')
    expect(range.startDate).toBe('2024-02-01')
    expect(range.endDateExclusive).toBe('2024-03-01')
  })

  it('throws on invalid year-month string', () => {
    expect(() => getMonthDateRange('invalid')).toThrow()
    expect(() => getMonthDateRange('2026-13')).toThrow()
  })

  it('formats month in Indonesian correctly', () => {
    expect(formatMonthIndonesian('2026-11')).toBe('November 2026')
    expect(formatMonthIndonesian('2026-01')).toBe('Januari 2026')
    expect(formatMonthIndonesian('2026-12')).toBe('Desember 2026')
    expect(formatMonthIndonesian('invalid')).toBe('invalid')
  })

  it('calculates previous month including year turnover', () => {
    expect(getPreviousYearMonth('2026-11')).toBe('2026-10')
    expect(getPreviousYearMonth('2026-01')).toBe('2025-12')
  })

  it('formats an ISO date in Indonesian short form', () => {
    expect(formatDateIndonesian('2026-11-18')).toBe('18 Nov 2026')
    expect(formatDateIndonesian('2026-01-05')).toBe('5 Jan 2026')
    expect(formatDateIndonesian('bukan-tanggal')).toBe('bukan-tanggal')
  })
})
