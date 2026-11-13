import { Card } from '../components/common/Card'
import { CalendarDays, BarChart3 } from 'lucide-react'

export function MonthlyPage() {
  return (
    <div className="space-y-6">
      <Card
        title="Rekapitulasi Pemakaian Bulanan"
        subtitle="Struktur antarmuka rekapitulasi data operasional (Akan terhubung di Phase 5)"
      >
        <div className="py-8 text-center border-2 border-dashed border-cream-200 rounded-lg">
          <CalendarDays className="w-10 h-10 text-coffee-600 mx-auto mb-2 opacity-50" />
          <h3 className="text-sm font-semibold text-coffee-950">Rekap Pemakaian Bahan Baku</h3>
          <p className="text-xs text-coffee-600 max-w-sm mx-auto mt-1">
            Mengakumulasi total Sold dan Calibration dari seluruh laporan harian dalam satu bulan untuk mengawasi ambang batas batas toleransi stok.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <span className="px-3 py-1 bg-cream-100 rounded-md text-xs text-coffee-800 border border-cream-200 font-medium flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-coffee-600" />
              Tab Sold vs Calibration
            </span>
          </div>
        </div>
      </Card>
    </div>
  )
}

