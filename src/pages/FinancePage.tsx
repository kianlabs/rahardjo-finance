import { Card } from '../components/common/Card'
import { TrendingUp, DollarSign, PieChart } from 'lucide-react'

export function FinancePage() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/10 text-emerald-700 rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-coffee-700 font-medium">Pendapatan Kotor</p>
              <p className="text-lg font-bold text-coffee-950">Mode Simulasi</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 text-amber-700 rounded-lg">
              <PieChart className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-coffee-700 font-medium">HPP Aktual</p>
              <p className="text-lg font-bold text-coffee-950">Mode Simulasi</p>
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-coffee-800/10 text-coffee-800 rounded-lg">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-coffee-700 font-medium">Laba Bersih</p>
              <p className="text-lg font-bold text-coffee-950">Mode Simulasi</p>
            </div>
          </div>
        </Card>
      </div>

      <Card
        title="Laporan Laba & Rugi (P&L)"
        subtitle="Struktur modul keuangan (Akan terhubung di Phase 7)"
      >
        <div className="py-8 text-center border-2 border-dashed border-cream-200 rounded-lg">
          <TrendingUp className="w-10 h-10 text-coffee-600 mx-auto mb-2 opacity-50" />
          <h3 className="text-sm font-semibold text-coffee-950">Ikhtisar Finansial & HPP</h3>
          <p className="text-xs text-coffee-600 max-w-sm mx-auto mt-1">
            Menghitung Laba Kotor dan Laba Bersih berdasarkan HPP riil bahan terpakai, serta membandingkannya dengan skenario patokan 40%.
          </p>
        </div>
      </Card>
    </div>
  )
}

