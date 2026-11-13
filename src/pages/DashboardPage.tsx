import {
  AlertTriangle,
  Info,
  CalendarCheck,
  CalendarDays,
  Wallet,
  TrendingUp,
} from 'lucide-react'
import type { PageId } from '../types/navigation'

interface DashboardPageProps {
  onNavigate?: (page: PageId) => void
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  // Variabel stok biji kopi dari latihan sebelumnya (tetap dipertahankan)
  const sisaBijiKopiGram = 1250

  return (
    <div className="space-y-5 text-stone-900">
      {/* =========================================================================
          ROW 1: 4 KPI CARDS (Persis Mockup)
         ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pendapatan Kotor */}
        <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
          <p className="text-xs font-medium text-stone-500">Pendapatan Kotor</p>
          <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 tracking-tight">
            Rp 152.876.000
          </p>
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-100">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                +12,5%
              </span>
              <span className="text-[10px] text-stone-400">vs Oktober 2026</span>
            </div>
            {/* Sparkline Hijau Menanjak */}
            <svg className="w-16 h-5 text-emerald-500 overflow-visible" viewBox="0 0 60 20">
              <path
                d="M 2 16 Q 15 14, 25 10 T 45 6 T 58 2"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: HPP (Aktual) */}
        <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
          <p className="text-xs font-medium text-stone-500">HPP (Aktual)</p>
          <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 tracking-tight">
            Rp 57.314.800
          </p>
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-100">
            <span className="text-[11px] text-stone-500">
              <strong className="text-stone-700">37,5%</strong> dari Pendapatan
            </span>
            <svg className="w-16 h-5 text-stone-400 overflow-visible" viewBox="0 0 60 20">
              <path
                d="M 2 12 Q 15 16, 30 8 T 48 10 T 58 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 3: Laba Kotor */}
        <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
          <p className="text-xs font-medium text-stone-500">Laba Kotor</p>
          <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 tracking-tight">
            Rp 95.561.200
          </p>
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-100">
            <span className="text-[11px] text-stone-500">
              <strong className="text-stone-700">62,5%</strong> dari Pendapatan
            </span>
            <svg className="w-16 h-5 text-emerald-500 overflow-visible" viewBox="0 0 60 20">
              <path
                d="M 2 14 Q 18 12, 32 6 T 58 3"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 4: Laba Bersih */}
        <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
          <p className="text-xs font-medium text-stone-500">Laba Bersih</p>
          <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 tracking-tight">
            Rp 41.238.600
          </p>
          <div className="flex items-center justify-between mt-3 pt-2 border-t border-stone-100">
            <span className="text-[11px] text-stone-500">
              <strong className="text-stone-700">26,9%</strong> dari Pendapatan
            </span>
            <svg className="w-16 h-5 text-emerald-500 overflow-visible" viewBox="0 0 60 20">
              <path
                d="M 2 15 Q 16 11, 35 9 T 58 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* =========================================================================
          ROW 2: PERINGATAN & NOTIFIKASI + RINGKASAN STOK (Persis Mockup)
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Kolom Kiri: Peringatan & Notifikasi (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-stone-900">Peringatan & Notifikasi</h2>
              <button
                type="button"
                className="text-xs text-stone-500 hover:text-stone-800 font-medium cursor-pointer"
              >
                Lihat semua
              </button>
            </div>

            <div className="space-y-3">
              {/* Item 1: Beans Espresso */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-stone-50/70 border border-stone-200/70">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold text-xs shrink-0">
                    !
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-stone-900">
                      Pemakaian Beans Espresso
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      93% dari batas bulanan (14.850 / 16.000 gr) • Sisa bar: {sisaBijiKopiGram} gr
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full shrink-0">
                  Mendekati Batas
                </span>
              </div>

              {/* Item 2: Fresh Milk */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-stone-50/70 border border-stone-200/70">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center font-bold text-xs shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-stone-900">Fresh Milk</h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Stok di bawah minimum (2.200 ml)
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                  Perlu Restock
                </span>
              </div>

              {/* Item 3: Indonesia Beans Gayo */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-stone-50/70 border border-stone-200/70">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                    <Info className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-stone-900">
                      Indonesia Beans Gayo
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      Kedaluwarsa dalam 7 hari (12 Nov 2026)
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full shrink-0">
                  Kedaluwarsa
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Ringkasan Stok (Donut Chart) (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs flex flex-col justify-between">
          <h2 className="text-sm font-bold text-stone-900 mb-3">Ringkasan Stok</h2>

          <div className="flex items-center justify-around gap-4 py-2">
            {/* Donut Chart SVG Persis Mockup */}
            <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                {/* Background Ring */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="#F3F4F6"
                  strokeWidth="12"
                />
                {/* Green Slice (Aman 67.7%) */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="#16A34A"
                  strokeWidth="12"
                  strokeDasharray="238.76"
                  strokeDashoffset="77.12"
                />
                {/* Amber Slice (Perlu Restock 22.6%) */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="#F59E0B"
                  strokeWidth="12"
                  strokeDasharray="238.76"
                  strokeDashoffset="184.8"
                  className="rotate-[243.7deg] origin-center"
                />
                {/* Red Slice (Habis 9.7%) */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="#EF4444"
                  strokeWidth="12"
                  strokeDasharray="238.76"
                  strokeDashoffset="215.6"
                  className="rotate-[325deg] origin-center"
                />
              </svg>

              {/* Teks Tengah Donut */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-stone-900 leading-none">31</span>
                <span className="text-[10px] text-stone-400 font-medium mt-0.5">Total Item</span>
              </div>
            </div>

            {/* Legend Samping Donut */}
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0"></span>
                <span className="text-stone-600 text-[11px]">Aman</span>
                <span className="font-bold text-stone-900 text-[11px] ml-auto">
                  21 <span className="font-normal text-stone-400">(67,7%)</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
                <span className="text-stone-600 text-[11px]">Perlu Restock</span>
                <span className="font-bold text-stone-900 text-[11px] ml-auto">
                  7 <span className="font-normal text-stone-400">(22,6%)</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0"></span>
                <span className="text-stone-600 text-[11px]">Habis</span>
                <span className="font-bold text-stone-900 text-[11px] ml-auto">
                  3 <span className="font-normal text-stone-400">(9,7%)</span>
                </span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-stone-400 text-center pt-2 border-t border-stone-100">
            Pembaruan otomatis berdasarkan riwayat penerimaan & shift
          </div>
        </div>
      </div>

      {/* =========================================================================
          ROW 3: TREN 6 BULAN + AKSES CEPAT (Persis Mockup)
         ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Kolom Kiri: Tren Pendapatan & Laba Bersih (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h2 className="text-sm font-bold text-stone-900">
                Tren Pendapatan & Laba Bersih (6 Bulan Terakhir)
              </h2>
              {/* Legend Grafik */}
              <div className="flex items-center gap-3 text-[11px] text-stone-500">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-2 rounded-xs bg-[#C5A880]"></span>
                  <span>Pendapatan Kotor</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2A1D17]"></span>
                  <span>Laba Bersih</span>
                </div>
              </div>
            </div>

            {/* Visualisasi Grafik Bar + Line (Custom SVG Responsif) */}
            <div className="h-44 w-full flex flex-col justify-end pt-4">
              <div className="h-full flex items-end justify-between gap-2 md:gap-4 px-2 border-b border-stone-200">
                {[
                  { month: 'Jun 2026', rev: 72, profit: 42 },
                  { month: 'Jul 2026', rev: 68, profit: 36 },
                  { month: 'Agu 2026', rev: 85, profit: 48 },
                  { month: 'Sep 2026', rev: 78, profit: 44 },
                  { month: 'Okt 2026', rev: 80, profit: 45 },
                  { month: 'Nov 2026', rev: 88, profit: 52 },
                ].map((d) => (
                  <div key={d.month} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                    <div className="w-full flex items-end justify-center gap-1 h-full">
                      {/* Bar Pendapatan Kotor (Warna Kopi Hangat) */}
                      <div
                        style={{ height: `${d.rev}%` }}
                        className="w-4 md:w-6 bg-[#C5A880] rounded-t-sm transition-all group-hover:bg-[#B39369]"
                        title={`Pendapatan: ${d.rev}%`}
                      />
                      {/* Point Marker Laba Bersih */}
                      <div
                        style={{ marginBottom: `${d.profit}%` }}
                        className="w-2 h-2 rounded-full bg-[#2A1D17] border border-white shadow-xs shrink-0"
                        title={`Laba Bersih: ${d.profit}%`}
                      />
                    </div>
                    <span className="text-[10px] text-stone-400 mt-2 truncate w-full text-center">
                      {d.month}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Akses Cepat (4 Tiles 2x2) (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs flex flex-col justify-between">
          <h2 className="text-sm font-bold text-stone-900 mb-3">Akses Cepat</h2>

          <div className="grid grid-cols-2 gap-3">
            {/* Tile 1: Laporan Harian */}
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('daily')}
              className="p-3.5 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-100 hover:border-stone-300 transition-all text-left flex flex-col justify-between cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-800 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-stone-900">Laporan Harian</p>
                <p className="text-[10px] text-stone-500 mt-0.5">Hari Ini</p>
              </div>
            </button>

            {/* Tile 2: Rekap Bulanan */}
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('monthly')}
              className="p-3.5 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-100 hover:border-stone-300 transition-all text-left flex flex-col justify-between cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-800 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-stone-900">Rekap Bulanan</p>
                <p className="text-[10px] text-stone-500 mt-0.5">November 2026</p>
              </div>
            </button>

            {/* Tile 3: Budget */}
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('budget')}
              className="p-3.5 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-100 hover:border-stone-300 transition-all text-left flex flex-col justify-between cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-800 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-stone-900">Budget</p>
                <p className="text-[10px] text-stone-500 mt-0.5">2026</p>
              </div>
            </button>

            {/* Tile 4: Laba Rugi */}
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('finance')}
              className="p-3.5 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-100 hover:border-stone-300 transition-all text-left flex flex-col justify-between cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-800 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-stone-900">Laba Rugi</p>
                <p className="text-[10px] text-stone-500 mt-0.5">November 2026</p>
              </div>
            </button>
          </div>

          <div className="mt-3 text-[10px] text-stone-400 text-right">
            Klik tombol untuk navigasi langsung ke modul
          </div>
        </div>
      </div>
    </div>
  )
}
