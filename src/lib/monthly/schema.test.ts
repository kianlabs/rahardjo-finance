import { describe, expect, it } from 'vitest'
import { validateMonthlyLimitInput } from './schema'

describe('validateMonthlyLimitInput', () => {
  it('converts empty inputs and nulls to null', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: '',
      monthlyWarningThreshold: null,
    })
    expect(res.success).toBe(true)
    expect(res.data?.monthlyUsageLimit).toBeNull()
    expect(res.data?.monthlyWarningThreshold).toBeNull()
  })

  it('accepts valid positive numbers with <= 3 decimals', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: 150.125,
      monthlyWarningThreshold: '120.5',
    })
    expect(res.success).toBe(true)
    expect(res.data?.monthlyUsageLimit).toBe(150.125)
    expect(res.data?.monthlyWarningThreshold).toBe(120.5)
  })

  it('rejects numbers with more than 3 decimal places', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: 100.1234,
      monthlyWarningThreshold: 80,
    })
    expect(res.success).toBe(false)
    expect(res.errors?.monthlyUsageLimit).toContain('Maksimal 3 angka di belakang koma')
  })

  it('rejects negative numbers', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: -10,
      monthlyWarningThreshold: 0,
    })
    expect(res.success).toBe(false)
    expect(res.errors?.monthlyUsageLimit).toContain('tidak boleh negatif')
  })

  it('rejects threshold greater than limit when both are set', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: 50,
      monthlyWarningThreshold: 60,
    })
    expect(res.success).toBe(false)
    expect(res.errors?.monthlyWarningThreshold).toContain('tidak boleh melebihi')
  })

  it('accepts threshold equal to limit', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: 50,
      monthlyWarningThreshold: 50,
    })
    expect(res.success).toBe(true)
    expect(res.data?.monthlyUsageLimit).toBe(50)
    expect(res.data?.monthlyWarningThreshold).toBe(50)
  })

  it('accepts threshold set when limit is null', () => {
    const res = validateMonthlyLimitInput({
      monthlyUsageLimit: null,
      monthlyWarningThreshold: 50,
    })
    expect(res.success).toBe(true)
    expect(res.data?.monthlyUsageLimit).toBeNull()
    expect(res.data?.monthlyWarningThreshold).toBe(50)
  })
})
