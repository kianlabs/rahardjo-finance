import { Skeleton } from '@/components/ui/states'

export function ShiftLoadingState() {
  return (
    <div className="grid gap-4" role="status" aria-label="Memuat data shift">
      <Skeleton className="h-11 w-full max-w-sm" />
      <div className="grid gap-3 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-56 w-full rounded-lg" />
        ))}
      </div>
      <span className="sr-only">Memuat data shift...</span>
    </div>
  )
}
