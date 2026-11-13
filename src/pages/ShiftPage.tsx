import { Card } from '../components/common/Card'
import { ClipboardList, Clock, AlertCircle } from 'lucide-react'

export function ShiftPage() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Shift 1 (Pagi)" subtitle="08:00 - 16:00 WIB">
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-xs text-coffee-700">Status Laporan</p>
              <p className="text-sm font-semibold text-emerald-700">Sudah Selesai</p>
            </div>
            <span className="px-2.5 py-1 text-xs rounded-md bg-emerald-100 text-emerald-800 font-medium">
              Tersubmit
            </span>
          </div>
        </Card>

        <Card title="Shift 2 (Sore - Malam)" subtitle="16:00 - 23:00 WIB">
          <div className="flex items-center justify-between pt-2">
            <div>
              <p className="text-xs text-coffee-700">Status Laporan</p>
              <p className="text-sm font-semibold text-amber-700">Sedang Berjalan</p>
            </div>
            <span className="px-2.5 py-1 text-xs rounded-md bg-amber-100 text-amber-800 font-medium flex items-center gap-1">
              <Clock className="w-3 h-3" /> Aktif
            </span>
          </div>
        </Card>
      </div>

      <Card
        title="Formulir Laporan Shift"
        subtitle="Struktur antarmuka laporan shift operasional (Akan terhubung di Phase 4)"
      >
        <div className="py-8 text-center border-2 border-dashed border-cream-200 rounded-lg">
          <ClipboardList className="w-10 h-10 text-coffee-600 mx-auto mb-2 opacity-50" />
          <h3 className="text-sm font-semibold text-coffee-950">Pencatatan Pemakaian Shift</h3>
          <p className="text-xs text-coffee-600 max-w-sm mx-auto mt-1">
            Mencatat stok awal, barang masuk, pemakaian penjualan (Sold), dan kalibrasi (Calibration) mesin secara terpisah.
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 px-3 py-1.5 rounded-md border border-amber-200">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Rumus: Closing = Opening + Incoming - Sold - Calibration</span>
          </div>
        </div>
      </Card>
    </div>
  )
}

