import { Coins, AlertCircle } from 'lucide-react';

import { Card } from '../common/Card';

export function DailyRevenueCard() {
  return (
    <Card
      title="Omzet & Keuangan Harian"
      subtitle="Ringkasan penerimaan penjualan kas dan non-tunai per hari"
    >
      <div className="p-4 bg-cream-100 border border-cream-200 rounded-lg flex items-start gap-3">
        <Coins className="w-5 h-5 text-coffee-600 mt-0.5 shrink-0" />
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-coffee-950">
            <AlertCircle className="w-4 h-4 text-amber-700" />
            <span>Input omzet belum tersedia (menunggu perubahan database)</span>
          </div>
          <p className="text-xs text-coffee-700 leading-relaxed">
            Sesuai roadmap, pencatatan omzet harian kedai akan diinput oleh Barista. Namun, skema tabel basis data saat ini belum menyediakan kolom omzet pada laporan shift maupun laporan harian.
          </p>
        </div>
      </div>
    </Card>
  );
}
