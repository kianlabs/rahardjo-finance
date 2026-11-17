import { useEffect, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  CalendarCheck,
  CalendarDays,
  Info,
  Wallet,
  TrendingUp,
} from 'lucide-react'
import type { PageId } from '../types/navigation'
import { loadDashboard } from '../lib/dashboard/load'
import type { DashboardModel } from '../lib/dashboard/summary'
import { formatRupiah } from '../lib/daily/revenue'

interface DashboardPageProps {
  onNavigate?: (page: PageId) => void
  showFinance?: boolean
}

const RING = 2 * Math.PI * 38

function formatQty(value: number): string {
  return value.toLocaleString('id-ID', { maximumFractionDigits: 3 })
}

function sliceLength(count: number, total: number): number {
  if (total <= 0 || count <= 0) return 0
  return (count / total) * RING
}

export function DashboardPage({ onNavigate, showFinance = false }: DashboardPageProps) {
  const [model, setModel] = useState<DashboardModel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    loadDashboard().then((result) => {
      if (cancelled) return
      setModel(result.data)
      setError(result.error)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (loading) {
    return <p className="text-sm text-stone-500">Memuat ringkasan bulan ini...</p>
  }

  if (error || !model) {
    return <p className="text-sm text-red-700">{error || 'Gagal memuat beranda'}</p>
  }

  const safeLen = sliceLength(model.stock.safeCount, model.stock.totalItems)
  const restockLen = sliceLength(model.stock.needRestockCount, model.stock.totalItems)
  const outLen = sliceLength(model.stock.outOfStockCount, model.stock.totalItems)
  const restockOffset = RING - safeLen
  const outOffset = RING - safeLen - restockLen
  const hasAlerts = model.usageAlerts.length > 0 || model.stockAlerts.length > 0

  return (
    <div className="space-y-5 text-stone-900">
      {showFinance && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Pendapatan Kotor"
          value={formatRupiah(model.revenue)}
          detail={`Omzet shift final, ${model.monthLabel}`}
        />
        <KpiCard
          label="HPP (Aktual)"
          value="Belum dihitung"
          detail="Pemakaian sudah tercatat. Nilai HPP menunggu biaya perolehan."
        />
        <KpiCard
          label="Laba Kotor"
          value="Belum ada data"
          detail="Butuh HPP aktual bulan ini."
        />
        <KpiCard
          label="Laba Bersih"
          value="Belum ada data"
          detail="Pengeluaran belum dicatat."
        />
      </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs">
          <h2 className="text-sm font-bold text-stone-900 mb-4">Peringatan & Notifikasi</h2>
          {hasAlerts ? (
            <div className="space-y-3">
              {model.usageAlerts.map((alert) => (
                <div key={alert.itemId} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-stone-50/70 border border-stone-200/70">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${alert.status === 'OVER_LIMIT' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700'}`}>
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-stone-900 truncate">Pemakaian {alert.itemName}</h3>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {alert.percentageOfLimit ?? 0}% dari batas ({formatQty(alert.totalUsage)} / {formatQty(alert.monthlyUsageLimit)} {alert.unitSymbol})
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 border ${alert.status === 'OVER_LIMIT' ? 'text-red-600 bg-red-50 border-red-200' : 'text-amber-700 bg-amber-50 border-amber-200'}`}>
                    {alert.status === 'OVER_LIMIT' ? 'Melewati Batas' : 'Mendekati Batas'}
                  </span>
                </div>
              ))}
              {model.stockAlerts.map((alert) => (
                <div key={alert.itemId} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-stone-50/70 border border-stone-200/70">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${alert.status === 'habis' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-700'}`}>
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-stone-900 truncate">{alert.itemName}</h3>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {alert.status === 'habis' ? 'Stok habis' : 'Stok di bawah minimum'} ({formatQty(alert.totalStock)} {alert.baseUnit})
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 border ${alert.status === 'habis' ? 'text-red-600 bg-red-50 border-red-200' : 'text-amber-700 bg-amber-50 border-amber-200'}`}>
                    {alert.status === 'habis' ? 'Habis' : 'Perlu Restock'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500">Tidak ada item yang melewati batas pemakaian atau di bawah stok minimum.</p>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs">
          <h2 className="text-sm font-bold text-stone-900 mb-3">Ringkasan Stok</h2>
          <div className="flex items-center justify-around gap-4 py-2">
            <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#F3F4F6" strokeWidth="12" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#16A34A" strokeWidth="12" strokeDasharray={`${safeLen} ${RING - safeLen}`} strokeDashoffset="0" />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#F59E0B" strokeWidth="12" strokeDasharray={`${restockLen} ${RING - restockLen}`} strokeDashoffset={restockOffset} />
                <circle cx="50" cy="50" r="38" fill="transparent" stroke="#EF4444" strokeWidth="12" strokeDasharray={`${outLen} ${RING - outLen}`} strokeDashoffset={outOffset} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-stone-900 leading-none">{model.stock.totalItems}</span>
                <span className="text-[10px] text-stone-400 font-medium mt-0.5">Total Item</span>
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <Legend color="bg-emerald-600" label="Aman" count={model.stock.safeCount} total={model.stock.totalItems} />
              <Legend color="bg-amber-500" label="Perlu Restock" count={model.stock.needRestockCount} total={model.stock.totalItems} />
              <Legend color="bg-red-500" label="Habis" count={model.stock.outOfStockCount} total={model.stock.totalItems} />
            </div>
          </div>
          <p className="text-[11px] text-stone-400 text-center pt-2 border-t border-stone-100">
            Dari saldo gudang saat ini
          </p>
        </section>
      </div>

      {showFinance && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs">
          <h2 className="text-sm font-bold text-stone-900">Tren Pendapatan & Laba Bersih</h2>
          <div className="mt-6 flex items-start gap-3 text-stone-500">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="text-xs">
              Grafik 6 bulan belum ditampilkan. Laba bersih butuh pencatatan pengeluaran, dan bulan-bulan sebelumnya belum punya rangkaian omzet yang bisa dibandingkan.
            </p>
          </div>
        </section>
      </div>
      )}

      <section className="bg-white rounded-xl p-5 border border-stone-200/90 shadow-2xs">
        <h2 className="text-sm font-bold text-stone-900 mb-3">Akses Cepat</h2>
        <div className="grid grid-cols-2 gap-3">
          <QuickLink icon={<CalendarCheck className="w-4 h-4" />} tone="bg-amber-500/10 text-amber-800" title="Laporan Harian" subtitle="Hari ini" onClick={() => onNavigate?.('daily')} />
          <QuickLink icon={<CalendarDays className="w-4 h-4" />} tone="bg-blue-500/10 text-blue-800" title="Rekap Bulanan" subtitle={model.monthLabel} onClick={() => onNavigate?.('monthly')} />
          {showFinance && <QuickLink icon={<Wallet className="w-4 h-4" />} tone="bg-emerald-500/10 text-emerald-800" title="Budget" subtitle="Belum tersedia" onClick={() => onNavigate?.('budget')} />}
          {showFinance && <QuickLink icon={<TrendingUp className="w-4 h-4" />} tone="bg-purple-500/10 text-purple-800" title="Laba Rugi" subtitle="Belum tersedia" onClick={() => onNavigate?.('finance')} />}
        </div>
      </section>
    </div>
  )
}

function KpiCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="bg-white rounded-xl p-4 md:p-5 border border-stone-200/90 shadow-2xs">
      <p className="text-xs font-medium text-stone-500">{label}</p>
      <p className="text-xl md:text-2xl font-bold text-stone-900 mt-1 tracking-tight">{value}</p>
      <p className="text-[11px] text-stone-500 mt-3 pt-2 border-t border-stone-100">{detail}</p>
    </div>
  )
}

function Legend({ color, label, count, total }: { color: string; label: string; count: number; total: number }) {
  const percent = total > 0 ? Math.round((count / total) * 1000) / 10 : 0
  return (
    <div className="flex items-center gap-2">
      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color}`} />
      <span className="text-stone-600 text-[11px]">{label}</span>
      <span className="font-bold text-stone-900 text-[11px] ml-auto">
        {count} <span className="font-normal text-stone-400">({percent.toLocaleString('id-ID')}%)</span>
      </span>
    </div>
  )
}

function QuickLink({
  icon,
  tone,
  title,
  subtitle,
  onClick,
}: {
  icon: ReactNode
  tone: string
  title: string
  subtitle: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="p-3.5 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-100 hover:border-stone-300 transition-all text-left flex flex-col justify-between cursor-pointer"
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${tone}`}>{icon}</div>
      <div>
        <p className="text-xs font-bold text-stone-900">{title}</p>
        <p className="text-[10px] text-stone-500 mt-0.5">{subtitle}</p>
      </div>
    </button>
  )
}
