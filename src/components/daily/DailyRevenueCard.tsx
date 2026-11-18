import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatRupiah, type DailyRevenueSummary } from '@/lib/daily/revenue'
import { DailyRevenueContent } from './DailyRevenueContent'

interface DailyRevenueCardProps {
  showRevenue: boolean
  revenue: DailyRevenueSummary | null
}

/** Admin-only. Renders nothing for other roles so Rupiah never reaches non-admin screens. */
export function DailyRevenueCard({ showRevenue, revenue }: DailyRevenueCardProps) {
  if (!showRevenue) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {revenue ? (
            <>
              Omzet hari ini <span className="num">{formatRupiah(revenue.totalFinal)}</span>
            </>
          ) : (
            'Omzet harian'
          )}
        </CardTitle>
        <CardDescription>Omzet per shift yang diinput Admin. Total hanya menjumlahkan shift final.</CardDescription>
      </CardHeader>
      <CardContent>
        {revenue ? (
          <DailyRevenueContent revenue={revenue} />
        ) : (
          <p className="text-sm text-muted-foreground">Data omzet belum tersedia untuk tanggal ini.</p>
        )}
      </CardContent>
    </Card>
  )
}
