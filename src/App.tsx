import { AppLayout } from './components/layout/AppLayout'
import { Card } from './components/common/Card'

function App() {
  // Variabel stok biji kopi dari latihan sebelumnya (dipertahankan secara utuh)
  const sisaBijiKopiGram = 1250

  return (
    <AppLayout title="Beranda Operasional">
      <div className="space-y-6">
        {/* Banner Identitas & Status Sistem */}
        <div className="bg-coffee-950 text-cream-50 rounded-2xl p-6 md:p-8 border border-coffee-800 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/30 mb-3">
                Phase 1: App Shell & Foundation
              </span>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-cream-50">
                ☕ Rahardjo Coffee
              </h1>
              <p className="text-sm text-cream-200/80 mt-1 max-w-xl">
                Sistem Manajemen Keuangan & Stok — satu sumber kebenaran operasional.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start md:self-auto px-4 py-2 rounded-xl bg-coffee-900 border border-coffee-800 text-xs text-cream-100">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              <span>Status: Operasional Siap</span>
            </div>
          </div>
        </div>

        {/* Konten Pemantauan Stok Bahan (Mempertahankan & Menata Variabel Latihan) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card
            title="Persediaan Biji Kopi"
            subtitle="Bahan Baku Utama Barista"
          >
            <div className="pt-2">
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-coffee-950">
                  {sisaBijiKopiGram.toLocaleString('id-ID')}
                </span>
                <span className="text-sm font-semibold text-coffee-700">gram</span>
              </div>
              <p className="text-xs text-coffee-600 mt-2">
                Stok fisik aktif di bar espresso.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}

export default App
