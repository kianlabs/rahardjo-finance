import { Coins } from 'lucide-react';
import { Card } from '../common/Card';
import { DailyRevenueContent } from './DailyRevenueContent';
import { formatRupiah, type DailyRevenueSummary } from '../../lib/daily/revenue';
interface DailyRevenueCardProps {
  showRevenue: boolean;
  revenue: DailyRevenueSummary | null;
}
export function DailyRevenueCard({ showRevenue, revenue }: DailyRevenueCardProps) {
  return (
    <Card
      title={
        showRevenue && revenue
          ? `Omzet hari ini ${formatRupiah(revenue.totalFinal)}`
          : 'Omzet Harian'
      }
      subtitle="Omzet per shift yang diinput Admin. Total hanya menjumlahkan shift final."
    >
      {!showRevenue && (
        <div className="p-4 bg-cream-100 border border-cream-200 rounded-lg flex items-center gap-3">
          <Coins className="w-5 h-5 text-coffee-600 shrink-0" />
          <p className="text-xs sm:text-sm text-coffee-800">Omzet hanya dapat dilihat Admin</p>
        </div>
      )}
      {showRevenue && revenue && <DailyRevenueContent revenue={revenue} />}
    </Card>
  );
}
