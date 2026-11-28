const JAKARTA_TIMEZONE = 'Asia/Jakarta'

/** Mengembalikan tanggal saat ini (YYYY-MM-DD) sesuai zona waktu Asia/Jakarta (WIB). */
export function currentJakartaDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const year = parts.find((part) => part.type === 'year')?.value ?? ''
  const month = parts.find((part) => part.type === 'month')?.value ?? ''
  const day = parts.find((part) => part.type === 'day')?.value ?? ''
  return `${year}-${month}-${day}`
}

/** Mengembalikan bulan saat ini (YYYY-MM) sesuai zona waktu Asia/Jakarta (WIB). */
export function currentJakartaYearMonth(date: Date = new Date()): string {
  return currentJakartaDate(date).slice(0, 7)
}
