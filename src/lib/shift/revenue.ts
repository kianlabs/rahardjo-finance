import { z } from 'zod'

export const MAX_REVENUE = 999999999999.99

export const revenueSchema = z
  .number({ error: 'Omzet harus berupa angka' })
  .min(0, 'Omzet tidak boleh negatif')
  .max(MAX_REVENUE, 'Omzet melebihi batas maksimal')
  .refine(
    (val) => Number.isFinite(val) && Math.abs(Math.round(val * 100) - val * 100) < 1e-5,
    'Maksimal 2 angka desimal'
  )

export interface RevenueParseResult {
  isValid: boolean
  value?: number
  error?: string
}

export function parseRevenueInput(raw: string): RevenueParseResult {
  const trimmed = (raw || '').trim()
  if (!trimmed) {
    return { isValid: false, error: 'Nominal omzet tidak boleh kosong' }
  }

  if (trimmed.startsWith('-')) {
    return { isValid: false, error: 'Omzet tidak boleh negatif' }
  }

  // Dots are thousand separators only ("1.250.000"); a dot used as a decimal
  // point ("1250000.50") must be rejected, not silently multiplied by 100.
  const plain = /^\d+(,\d+)?$/
  const grouped = /^\d{1,3}(\.\d{3})+(,\d+)?$/
  if (!plain.test(trimmed) && !grouped.test(trimmed)) {
    return { isValid: false, error: 'Format omzet tidak valid. Gunakan titik untuk ribuan dan koma untuk desimal, contoh 1.250.000,50' }
  }

  const commaParts = trimmed.split(',')
  if (commaParts.length > 2) {
    return { isValid: false, error: 'Format desimal tidak valid' }
  }

  if (commaParts.length === 2 && commaParts[1].length > 2) {
    return { isValid: false, error: 'Maksimal 2 angka desimal' }
  }

  const withoutDots = trimmed.replace(/\./g, '')
  const normalized = withoutDots.replace(',', '.')
  const num = Number(normalized)

  if (!Number.isFinite(num)) {
    return { isValid: false, error: 'Nominal omzet tidak valid' }
  }

  const parsed = revenueSchema.safeParse(num)
  if (!parsed.success) {
    return { isValid: false, error: parsed.error.issues[0]?.message ?? 'Nominal omzet tidak valid' }
  }

  return { isValid: true, value: num }
}
