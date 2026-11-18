import { BrandMark } from './BrandMark'

export function AppLoading() {
  return (
    <div
      className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background p-4"
      role="status"
      aria-live="polite"
    >
      <span className="flex size-10 animate-pulse items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <BrandMark className="h-5 w-auto" />
      </span>
      <p className="text-sm text-muted-foreground">Memuat Rahardjo Coffee…</p>
    </div>
  )
}
