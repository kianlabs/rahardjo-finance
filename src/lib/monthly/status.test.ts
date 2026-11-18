import { describe, expect, it } from 'vitest'
import {
  calcMonthlyStatus,
  calcPercentageOfLimit,
  getStatusLabel,
  roundQty,
} from './status'

describe('status and rounding logic', () => {
  it('rounds decimal values to 3 decimals', () => {
    expect(roundQty(0.1234)).toBe(0.123)
    expect(roundQty(0.1236)).toBe(0.124)
    expect(roundQty(0.1 + 0.2)).toBe(0.3)
    expect(roundQty(10.0001)).toBe(10)
  })

  it('returns NO_LIMIT when limit is null or undefined', () => {
    expect(calcMonthlyStatus(100, null, 50)).toBe('NO_LIMIT')
    expect(calcMonthlyStatus(100, undefined, null)).toBe('NO_LIMIT')
    expect(calcMonthlyStatus(0, null, null)).toBe('NO_LIMIT')
  })

  it('evaluates status at exactly the threshold', () => {
    // Exactly at threshold -> WARNING
    expect(calcMonthlyStatus(80, 100, 80)).toBe('WARNING')
  })

  it('evaluates status at exactly the limit', () => {
    // Exactly at limit -> OVER_LIMIT
    expect(calcMonthlyStatus(100, 100, 80)).toBe('OVER_LIMIT')
  })

  it('evaluates status when usage is above limit', () => {
    expect(calcMonthlyStatus(105.5, 100, 80)).toBe('OVER_LIMIT')
  })

  it('evaluates status when usage is below threshold', () => {
    expect(calcMonthlyStatus(79.999, 100, 80)).toBe('SAFE')
  })

  it('evaluates status when threshold is null and usage is below limit', () => {
    expect(calcMonthlyStatus(99.9, 100, null)).toBe('SAFE')
  })

  it('evaluates status when threshold is null and usage reaches limit', () => {
    expect(calcMonthlyStatus(100, 100, null)).toBe('OVER_LIMIT')
  })

  it('calculates percentage of limit properly', () => {
    expect(calcPercentageOfLimit(50, 100)).toBe(50)
    expect(calcPercentageOfLimit(33.333, 100)).toBe(33.333)
    expect(calcPercentageOfLimit(120, 100)).toBe(120)
    expect(calcPercentageOfLimit(50, null)).toBeNull()
    expect(calcPercentageOfLimit(50, 0)).toBeNull()
  })

  it('returns correct Indonesian status labels', () => {
    expect(getStatusLabel('NO_LIMIT')).toBe('Belum ada batas')
    expect(getStatusLabel('OVER_LIMIT')).toBe('Melewati batas')
    expect(getStatusLabel('WARNING')).toBe('Peringatan')
    expect(getStatusLabel('SAFE')).toBe('Aman')
  })
})
