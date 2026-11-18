/** Parses a user-typed number ("1,5" → 1.5). Empty → null, invalid → NaN. */
export function parseAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (!trimmed) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : Number.NaN
}
