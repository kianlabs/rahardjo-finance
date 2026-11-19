const compactFormatter = new Intl.NumberFormat('id-ID', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** Short Rupiah for chart axes, e.g. "Rp 1,2 jt". */
export function formatRupiahCompact(value: number): string {
  return `Rp\u00a0${compactFormatter.format(value)}`
}

export function formatPercent(value: number, fractionDigits = 0): string {
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: fractionDigits })}%`
}

/** "2026-11" -> "Nov 26" for compact month axes. */
export function formatMonthShort(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  if (!year || !month) return yearMonth
  return new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(
    new Date(year, month - 1, 1),
  )
}
