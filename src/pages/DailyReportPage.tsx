import { Card } from '../components/common/Card'
import { CalendarCheck, Clock, AlertCircle } from 'lucide-react'

export function DailyReportPage() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Shift 1 (Pagi)" subtitle="07:00 - 15:00 WIB • Incharge: Siti A.">
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-xs text-coffee-700">Status Harian</p>
              <p className="text-sm font-semibold text-emerald-700">Selesai & Tersimpan</p>
            </div>
            <span className="px-2.5 py-1 text-xs rounded-md bg-emerald-100 text-emerald-800 font-medium">
              Tersimpan
            </span>
          </div>
        </Card>

        <Card title="Shift 2 (Sore - Malam)" subtitle="15:00 - 23:00 WIB • Incharge: Belum dimulai">
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-xs text-coffee-700">Status Harian</p>
              <p className="text-sm font-semibold text-stone-500">Menunggu Shift</p>
            </div>
            <span className="px-2.5 py-1 text-xs rounded-md bg-stone-100 text-stone-700 font-medium flex items-center gap-1">
              <Clock className="w-3 h-3" /> Menunggu
            </span>
          </div>
        </Card>
      </div>

      <Card
        title="Daily Beverage Inventory (Laporan Harian)"
        subtitle="Struktur modul laporan harian gabungan (Akan dibangun pada Siklus Layar 3 sesuai Mockup)"
      >
        <div className="py-8 text-center border-2 border-dashed border-cream-200 rounded-lg">
          <CalendarCheck className="w-10 h-10 text-coffee-600 mx-auto mb-2 opacity-50" />
          <h3 className="text-sm font-semibold text-coffee-950">Laporan Harian Gabungan Shift</h3>
          <p className="text-xs text-coffee-600 max-w-md mx-auto mt-1">
            Modul ini mencatat inventaris harian kedai: Open + Incoming 1 + Incoming 2 - Sold - Pemakaian Kalibrasi = Close.
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 px-3 py-1.5 rounded-md border border-amber-200">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Placeholder Laporan Harian terpisah dari Laporan Shift mandiri</span>
          </div>
        </div>
      </Card>
    </div>
  )
}
