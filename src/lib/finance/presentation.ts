// Legacy class strings (finance pages now use shadcn Input/Button). Theme tokens only.
export const inputClass =
  'w-full h-11 md:h-9 text-base md:text-sm px-3 py-2 bg-background rounded-md border border-input text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

export const buttonClass =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 bg-primary hover:bg-primary/90 text-primary-foreground rounded-md text-sm font-medium cursor-pointer disabled:pointer-events-none disabled:opacity-50'

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-md border bg-background hover:bg-muted text-sm font-medium text-foreground cursor-pointer disabled:pointer-events-none disabled:opacity-50'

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
