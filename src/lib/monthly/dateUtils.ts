import type { MonthRange } from './types'

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export function getCurrentYearMonth(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function getMonthDateRange(yearMonth: string): MonthRange {
  const parts = yearMonth.split('-')
  const year = Number.parseInt(parts[0], 10)
  const month = Number.parseInt(parts[1], 10)

  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    throw new Error(`Format bulan tidak valid: ${yearMonth}`)
  }

  const paddedMonth = String(month).padStart(2, '0')
  const startDate = `${year}-${paddedMonth}-01`

  if (month === 12) {
    return {
      yearMonth,
      startDate,
      endDateExclusive: `${year + 1}-01-01`,
    }
  }

  const paddedNextMonth = String(month + 1).padStart(2, '0')
  return {
    yearMonth,
    startDate,
    endDateExclusive: `${year}-${paddedNextMonth}-01`,
  }
}

export function formatMonthIndonesian(yearMonth: string): string {
  const parts = yearMonth.split('-')
  const year = Number.parseInt(parts[0], 10)
  const month = Number.parseInt(parts[1], 10)

  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    return yearMonth
  }

  const monthName = MONTH_NAMES_ID[month - 1]
  return `${monthName} ${year}`
}

export function getPreviousYearMonth(yearMonth: string): string {
  const parts = yearMonth.split('-')
  const year = Number.parseInt(parts[0], 10)
  const month = Number.parseInt(parts[1], 10)
  if (Number.isNaN(year) || Number.isNaN(month) || month < 1 || month > 12) {
    throw new Error(`Format bulan tidak valid: ${yearMonth}`)
  }
  if (month === 1) return `${year - 1}-12`
  return `${year}-${String(month - 1).padStart(2, '0')}`
}

const SHORT_MONTH_NAMES_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

/** "2026-11-18" -> "18 Nov 2026". Mengembalikan string asli bila tidak valid. */
export function formatDateIndonesian(isoDate: string): string {
  const parts = isoDate.split('-')
  const year = Number.parseInt(parts[0], 10)
  const month = Number.parseInt(parts[1], 10)
  const day = Number.parseInt(parts[2], 10)
  if (
    parts.length !== 3 ||
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return isoDate
  }
  return `${day} ${SHORT_MONTH_NAMES_ID[month - 1]} ${year}`
}
