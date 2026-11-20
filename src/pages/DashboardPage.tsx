import { AdminDashboard } from '@/components/dashboard/AdminDashboard'
import { BaristaDashboard } from '@/components/dashboard/BaristaDashboard'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ui/states'
import { useAuth } from '@/lib/auth/useAuth'
import { useDashboardQuery } from '@/queries/dashboard'
import { errorMessage } from '@/queries/unwrap'
import type { PageId } from '@/types/navigation'

interface DashboardPageProps {
  onNavigate?: (page: PageId) => void
  showFinance?: boolean
}

function DashboardSkeleton() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6" aria-busy="true" aria-label="Memuat beranda">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-xl xl:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  )
}

export function DashboardPage({ onNavigate, showFinance }: DashboardPageProps) {
  const { profile } = useAuth()
  const { data, error, isLoading, refetch } = useDashboardQuery()
  const isAdmin = showFinance === true && profile?.role === 'ADMIN'

  if (isLoading) return <DashboardSkeleton />
  if (error || !data) {
    return <ErrorState title="Beranda gagal dimuat" message={errorMessage(error)} onRetry={() => void refetch()} />
  }

  return isAdmin ? (
    <AdminDashboard model={data} onNavigate={onNavigate} />
  ) : (
    <BaristaDashboard model={data} onNavigate={onNavigate} />
  )
}
