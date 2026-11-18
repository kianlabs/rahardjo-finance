export const inputClass =
  'w-full text-sm px-3 py-2 bg-white rounded-lg border border-neutral-200 text-coffee-950 focus:outline-none focus:ring-1 focus:ring-coffee-700'

export const buttonClass =
  'inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-coffee-950 hover:bg-coffee-900 text-cream-50 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50'

export const secondaryButtonClass =
  'inline-flex items-center justify-center px-3 py-2 rounded-lg border border-neutral-200 bg-white text-xs font-semibold text-coffee-900 cursor-pointer disabled:opacity-50'

export function todayIsoDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export function currentYearMonth(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${now.getFullYear()}-${month}`
}
