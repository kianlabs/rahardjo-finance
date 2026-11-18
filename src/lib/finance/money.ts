export function readNumeric(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim())) {
    const parsed = Number(value.trim())
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`
}

/** Angka saja tanpa simbol, untuk dipakai bersama komponen <Money/>. */
export function formatRupiahNumber(amount: number): string {
  return Math.round(amount).toLocaleString('id-ID')
}

export function formatQuantity(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 3,
  }).format(amount)
}

export function formatPercentFromRate(rate: number): string {
  return `${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(rate * 100)}%`
}
