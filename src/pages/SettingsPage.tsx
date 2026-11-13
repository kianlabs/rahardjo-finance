import { Card } from '../components/common/Card'
import { ShieldCheck, DatabaseBackup } from 'lucide-react'

export function SettingsPage() {
  return (
    <div className="space-y-6">
      <Card
        title="Pengaturan & Tata Kelola Sistem"
        subtitle="Struktur administrasi aplikasi (Akan terhubung di Phase 8 & 9)"
      >
        <div className="space-y-4 pt-2">
          <div className="flex items-start gap-3 p-4 rounded-lg bg-cream-100 border border-cream-200">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-coffee-950">Audit Log & Keamanan</h4>
              <p className="text-xs text-coffee-700 mt-0.5">
                Mencatat setiap mutasi stok dan transaksi keuangan secara transparan tanpa manipulasi.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-4 rounded-lg bg-cream-100 border border-cream-200">
            <DatabaseBackup className="w-5 h-5 text-coffee-800 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-coffee-950">Fitur Backup Now</h4>
              <p className="text-xs text-coffee-700 mt-0.5">
                Prosedur ekspor manual ke Google Sheets dan arsip versi database PostgreSQL untuk pemulihan darurat.
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  )
}
