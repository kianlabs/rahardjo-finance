import { ChartCard } from '@/components/charts/ChartCard'
import { RevenueTrendChart } from '@/components/charts/RevenueTrendChart'
import { useMonthCloseTrend } from '@/queries/finance'

export function RevenueTrendCard({ yearMonth, className }: { yearMonth: string; className?: string }) {
  const trend = useMonthCloseTrend(yearMonth, 6)
  const hasData = trend.points.some((p) => p.revenue > 0 || (p.actualHpp ?? 0) > 0)

  return (
    <ChartCard
      className={className}
      title="Tren 6 bulan"
      description="Pendapatan kotor, HPP aktual, dan laba kotor per bulan"
      isLoading={trend.isLoading}
      isEmpty={!hasData}
      emptyTitle="Belum ada pendapatan atau HPP"
      emptyDescription="Grafik terisi setelah data pendapatan bulanan atau konsumsi bahan tercatat."
      footer={
        trend.failedCount > 0
          ? `${trend.failedCount} bulan gagal dimuat dan tidak ditampilkan.`
          : 'Laba kotor kosong pada bulan yang HPP aktualnya belum lengkap.'
      }
    >
      <RevenueTrendChart points={trend.points} />
    </ChartCard>
  )
}
