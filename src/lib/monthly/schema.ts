import { z } from 'zod'

function parseNullableNumber(val: unknown): unknown {
  if (val === '' || val === null || val === undefined) {
    return null
  }
  if (typeof val === 'string') {
    const trimmed = val.trim()
    if (trimmed === '') {
      return null
    }
    const num = Number(trimmed)
    return Number.isNaN(num) ? val : num
  }
  return val
}

const optionalDecimalSchema = z.preprocess(
  parseNullableNumber,
  z
    .number({ message: 'Harus berupa angka' })
    .min(0, 'Nilai tidak boleh negatif')
    .refine(
      (n) => {
        const parts = n.toString().split('.')
        return !parts[1] || parts[1].length <= 3
      },
      { message: 'Maksimal 3 angka di belakang koma' }
    )
    .nullable()
)

export const monthlyLimitFormSchema = z
  .object({
    monthlyUsageLimit: optionalDecimalSchema,
    monthlyWarningThreshold: optionalDecimalSchema,
  })
  .refine(
    (data) => {
      const { monthlyUsageLimit, monthlyWarningThreshold } = data
      if (monthlyUsageLimit !== null && monthlyWarningThreshold !== null) {
        return monthlyWarningThreshold <= monthlyUsageLimit
      }
      return true
    },
    {
      message: 'Ambang batas peringatan tidak boleh melebihi batas pemakaian bulanan',
      path: ['monthlyWarningThreshold'],
    }
  )

export type MonthlyLimitFormInput = z.infer<typeof monthlyLimitFormSchema>

export interface MonthlyLimitValidationResult {
  success: boolean
  data?: MonthlyLimitFormInput
  errors?: Record<string, string>
}

export function validateMonthlyLimitInput(input: unknown): MonthlyLimitValidationResult {
  const result = monthlyLimitFormSchema.safeParse(input)
  if (result.success) {
    return { success: true, data: result.data }
  }

  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0] ? String(issue.path[0]) : 'general'
    if (!errors[field]) {
      errors[field] = issue.message
    }
  }

  return { success: false, errors }
}
