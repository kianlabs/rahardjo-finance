import { useEffect, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Coffee,
  Coins,
  Package,
  PackageCheck,
  PlusCircle,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { useAuth } from '../lib/auth/useAuth'
import { formatRupiah } from '../lib/daily/revenue'
import { loadDashboard } from '../lib/dashboard/load'
import type { DashboardModel } from '../lib/dashboard/summary'
import type { PageId } from '../types/navigation'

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

function getTimeGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 11) return 'Selamat Pagi'
  if (hour < 15) return 'Selamat Siang'
  if (hour < 18) return 'Selamat Sore'
  return 'Selamat Malam'
}

export function DashboardPage({ onNavigate, showFinance = false }: DashboardPageProps) {
  const { profile } = useAuth()
  const role = profile?.role ?? 'BARISTA'
  const isAdmin = role === 'ADMIN'

  const [model, setModel] = useState<DashboardModel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  function loadData() {
    setLoading(true)
    setError(null)
    loadDashboard().then((result) => {
      setModel(result.data)
      setError(result.error)
      setLoading(false)
    })
  }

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
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-2xl bg-stone-200/80" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-28 rounded-2xl bg-stone-200/80" />
          <div className="h-28 rounded-2xl bg-stone-200/80" />
          <div className="h-28 rounded-2xl bg-stone-200/80" />
          <div className="h-28 rounded-2xl bg-stone-200/80" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-64 rounded-2xl bg-stone-200/80" />
          <div className="lg:col-span-5 h-64 rounded-2xl bg-stone-200/80" />
        </div>
      </div>
    )
  }

  if (error || !model) {
    return (
      <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-800 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-red-600" />
          <h2 className="text-base font-bold">Gagal Memuat Beranda</h2>
        </div>
        <p className="text-xs text-red-700">{error || 'Data dashboard tidak tersedia'}</p>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer transition-colors"
        >
          Coba Muat Ulang
        </button>
      </div>
    )
  }

  const total = model.stock.totalItems || 1
  const safePercent = Math.round((model.stock.safeCount / total) * 100)
  const restockPercent = Math.round((model.stock.needRestockCount / total) * 100)
  const outPercent = Math.round((model.stock.outOfStockCount / total) * 100)

  const safeLen = sliceLength(model.stock.safeCount, model.stock.totalItems)
  const restockLen = sliceLength(model.stock.needRestockCount, model.stock.totalItems)
  const outLen = sliceLength(model.stock.outOfStockCount, model.stock.totalItems)
  const restockOffset = RING - safeLen
  const outOffset = RING - safeLen - restockLen
  const hasAlerts = model.usageAlerts.length > 0 || model.stockAlerts.length > 0

  const greetingTime = getTimeGreeting()
  const userName = profile?.fullName || (isAdmin ? 'Admin' : 'Barista')

  return (
    <div className="space-y-6 text-stone-900">
      {/* 1. Hero Welcome Banner with Quick Actions */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#23150D] via-[#2F1D13] to-[#1A100B] text-white p-6 md:p-8 border border-amber-900/40 shadow-sm">
        {/* Soft background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1.5">
                  {isAdmin ? '👑 Manajemen & Owner' : '☕ Barista On-Duty'}
                </span>
                <span className="text-stone-400 text-xs hidden sm:inline">•</span>
                <span className="text-stone-300 text-xs font-medium hidden sm:inline">
                  Periode {model.monthLabel}
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-[#FBF8F4] tracking-tight">
                {greetingTime}, {userName}!
              </h1>
              <p className="text-stone-300 text-xs md:text-sm mt-1 max-w-2xl leading-relaxed">
                Pantau ritme operasional harian, status pemakaian bahan baku, dan kesiapan stok meja bar Rahardjo Coffee secara real-time.
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="mt-6 pt-5 border-t border-amber-900/40 flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigate?.('shift')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-95 text-stone-950 font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 text-stone-950" />
              <span>📝 Input Laporan Shift Hari Ini</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('warehouse')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-cream-50 border border-white/20 font-semibold text-xs transition-all cursor-pointer"
            >
              <Package className="w-4 h-4 text-amber-300" />
              <span>📦 Ambil Stok dari Gudang</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate?.('daily')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-cream-50 border border-white/20 font-semibold text-xs transition-all cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4 text-emerald-300" />
              <span>📊 Rekap Harian Kedai</span>
            </button>

            {showFinance && (
              <button
                type="button"
                onClick={() => onNavigate?.('finance')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-cream-50 border border-white/20 font-semibold text-xs transition-all cursor-pointer"
              >
                <TrendingUp className="w-4 h-4 text-amber-300" />
                <span>💰 Laba Rugi</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. KPI Cards */}
      {showFinance ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={Coins}
            tone="bg-emerald-50 text-emerald-700 border-emerald-200"
            label="Omzet Kedai (Pendapatan Kotor)"
            value={formatRupiah(model.revenue)}
            badge="Shift Final"
            badgeTone="bg-emerald-100 text-emerald-800"
            detail={`Akumulasi omzet kasir periode ${model.monthLabel}`}
          />
          <KpiCard
            icon={Coffee}
            tone="bg-amber-50 text-amber-700 border-amber-200"
            label="HPP Aktual Bahan"
            value="Tercatat per Shift"
            badge="Otomatis"
            badgeTone="bg-amber-100 text-amber-800"
            detail="Pemakaian bahan terekam dari input shift barista"
          />
          <KpiCard
            icon={PackageCheck}
            tone="bg-blue-50 text-blue-700 border-blue-200"
            label="Kesiapan Stok Kedai"
            value={`${model.stock.safeCount} / ${model.stock.totalItems} SKU`}
            badge={`${safePercent}% Aman`}
            badgeTone="bg-blue-100 text-blue-800"
            detail={`${model.stock.needRestockCount} restock • ${model.stock.outOfStockCount} habis`}
          />
          <KpiCard
            icon={AlertTriangle}
            tone="bg-rose-50 text-rose-700 border-rose-200"
            label="Perhatian & Restock"
            value={`${model.stockAlerts.length + model.usageAlerts.length} Perhatian`}
            badge={model.stockAlerts.length > 0 ? 'Perlu Restock' : 'Normal'}
            badgeTone={model.stockAlerts.length > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}
            detail={`${model.stockAlerts.length} stok kritis • ${model.usageAlerts.length} batas limit`}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            icon={PackageCheck}
            tone="bg-emerald-50 text-emerald-700 border-emerald-200"
            label="Bahan Siap Pakai di Bar & Gudang"
            value={`${model.stock.safeCount} Bahan Aman`}
            badge="Siap Pakai"
            badgeTone="bg-emerald-100 text-emerald-800"
            detail={`Dari total ${model.stock.totalItems} bahan baku terdaftar`}
          />
          <KpiCard
            icon={Package}
            tone="bg-amber-50 text-amber-700 border-amber-200"
            label="Bahan Perlu Restock Segera"
            value={`${model.stock.needRestockCount} Bahan`}
            badge={model.stock.needRestockCount > 0 ? 'Reorder' : 'Terkendali'}
            badgeTone={model.stock.needRestockCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-600'}
            detail="Persediaan di bawah batas minimum operasional"
          />
          <KpiCard
            icon={AlertOctagon}
            tone="bg-rose-50 text-rose-700 border-rose-200"
            label="Stok Habis (Kosong)"
            value={`${model.stock.outOfStockCount} Bahan`}
            badge={model.stock.outOfStockCount > 0 ? 'Kritis' : 'Tersedia'}
            badgeTone={model.stock.outOfStockCount > 0 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}
            detail="Bahan kosong, perlu penambahan dari gudang/vendor"
          />
          <KpiCard
            icon={Coffee}
            tone="bg-purple-50 text-purple-700 border-purple-200"
            label="Peringatan Toleransi Pemakaian"
            value={`${model.usageAlerts.length} Bahan`}
            badge={model.usageAlerts.length > 0 ? 'Toleransi' : 'Terkontrol'}
            badgeTone={model.usageAlerts.length > 0 ? 'bg-purple-100 text-purple-800' : 'bg-stone-100 text-stone-600'}
            detail="Konsumsi mendekati atau melebihi kuota bulanan"
          />
        </div>
      )}

      {/* 3. Alerts & Stock Health Distribution Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Restock alerts and critical inventory */}
        <section className="lg:col-span-7 bg-white rounded-2xl p-5 md:p-6 border border-stone-200/90 shadow-[0_1px_4px_rgba(43,30,22,0.04)]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-stone-900 tracking-tight">
                Peringatan Operasional & Restock Bahan
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Bahan baku yang membutuhkan perhatian langsung barista atau admin
              </p>
            </div>
            {hasAlerts && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                {model.stockAlerts.length + model.usageAlerts.length} Perlu Tindakan
              </span>
            )}
          </div>

          {hasAlerts ? (
            <div className="space-y-3">
              {/* Stok alerts: Habis atau Restock */}
              {model.stockAlerts.map((alert) => {
                const isOut = alert.status === 'habis'
                return (
                  <div
                    key={alert.itemId}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-colors ${
                      isOut
                        ? 'bg-red-50/60 border-red-200/80 hover:bg-red-50'
                        : 'bg-amber-50/60 border-amber-200/80 hover:bg-amber-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                          isOut ? 'bg-red-600 text-white' : 'bg-amber-500 text-white'
                        }`}
                      >
                        {isOut ? (
                          <AlertOctagon className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-stone-900 truncate">
                            {alert.itemName}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                              isOut
                                ? 'bg-red-100 text-red-800 border-red-300'
                                : 'bg-amber-100 text-amber-800 border-amber-300'
                            }`}
                          >
                            {isOut ? 'Stok Habis' : 'Perlu Restock'}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-600 mt-0.5">
                          {isOut
                            ? 'Stok kosong total di gudang & bar'
                            : `Sisa stok: ${formatQty(alert.totalStock)} ${alert.baseUnit} (di bawah batas minimum)`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate?.('warehouse')}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:border-stone-300 text-stone-700 font-semibold text-xs shrink-0 cursor-pointer transition-all shadow-2xs flex items-center gap-1"
                    >
                      <span>Ambil Stok</span>
                      <ArrowRight className="w-3 h-3 text-stone-400" />
                    </button>
                  </div>
                )
              })}

              {/* Usage alerts: Batas toleransi */}
              {model.usageAlerts.map((alert) => {
                const isOver = alert.status === 'OVER_LIMIT'
                const pct = alert.percentageOfLimit ?? 0
                return (
                  <div
                    key={alert.itemId}
                    className="p-3.5 rounded-xl bg-stone-50/80 border border-stone-200/80 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isOver ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          <Coffee className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-stone-900 truncate">
                            Pemakaian {alert.itemName}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                          isOver
                            ? 'bg-red-100 text-red-800 border-red-300'
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}
                      >
                        {isOver ? 'Melewati Batas' : 'Mendekati Batas'} ({pct}%)
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="w-full bg-stone-200 rounded-full h-2 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isOver ? 'bg-red-600' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-stone-500">
                        <span>
                          Terpakai: {formatQty(alert.totalUsage)} {alert.unitSymbol}
                        </span>
                        <span>
                          Batas Kuota: {formatQty(alert.monthlyUsageLimit)} {alert.unitSymbol}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-3 bg-stone-50/60 rounded-xl border border-stone-200/60">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-2xs">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-stone-900">
                  Semua Stok & Pemakaian Normal
                </h3>
                <p className="text-[11px] text-stone-500 mt-0.5 max-w-sm">
                  Tidak ada bahan baku yang melewati batas pemakaian atau berada di bawah stok minimum. Operasional kedai prima!
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Polished SVG Donut & Bar Progress for Stock Levels */}
        <section className="lg:col-span-5 bg-white rounded-2xl p-5 md:p-6 border border-stone-200/90 shadow-[0_1px_4px_rgba(43,30,22,0.04)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-stone-900 tracking-tight">
                  Ringkasan Stok Bahan
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Distribusi ketersediaan stok di Gudang & Meja Bar
                </p>
              </div>
            </div>

            {/* SVG Donut Chart with Center KPI */}
            <div className="flex items-center justify-around gap-4 py-3">
              <div className="relative w-34 h-34 flex items-center justify-center shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#F3F4F6"
                    strokeWidth="11"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#10B981"
                    strokeWidth="11"
                    strokeDasharray={`${safeLen} ${RING - safeLen}`}
                    strokeDashoffset="0"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#F59E0B"
                    strokeWidth="11"
                    strokeDasharray={`${restockLen} ${RING - restockLen}`}
                    strokeDashoffset={restockOffset}
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#EF4444"
                    strokeWidth="11"
                    strokeDasharray={`${outLen} ${RING - outLen}`}
                    strokeDashoffset={outOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-black text-stone-900 leading-none tracking-tight">
                    {model.stock.totalItems}
                  </span>
                  <span className="text-[10px] text-stone-400 font-bold uppercase tracking-wider mt-1">
                    Total SKU
                  </span>
                </div>
              </div>

              {/* Legend with exact count and percentage */}
              <div className="space-y-2.5 text-xs flex-1 max-w-[180px]">
                <LegendItem
                  color="bg-emerald-500"
                  label="Aman"
                  count={model.stock.safeCount}
                  percent={safePercent}
                />
                <LegendItem
                  color="bg-amber-500"
                  label="Perlu Restock"
                  count={model.stock.needRestockCount}
                  percent={restockPercent}
                />
                <LegendItem
                  color="bg-rose-500"
                  label="Stok Habis"
                  count={model.stock.outOfStockCount}
                  percent={outPercent}
                />
              </div>
            </div>

            {/* Polished Stacked Bar Progress */}
            <div className="mt-4 pt-4 border-t border-stone-100 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-stone-500">
                <span className="font-medium">Distribusi Stok Total</span>
                <span className="font-bold text-stone-800">{safePercent}% Siap Pakai</span>
              </div>
              <div className="w-full h-3 rounded-full bg-stone-100 overflow-hidden flex shadow-inner">
                <div
                  style={{ width: `${safePercent}%` }}
                  className="bg-emerald-500 h-full transition-all duration-500"
                  title={`Aman: ${safePercent}%`}
                />
                <div
                  style={{ width: `${restockPercent}%` }}
                  className="bg-amber-500 h-full transition-all duration-500"
                  title={`Perlu Restock: ${restockPercent}%`}
                />
                <div
                  style={{ width: `${outPercent}%` }}
                  className="bg-rose-500 h-full transition-all duration-500"
                  title={`Habis: ${outPercent}%`}
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate?.('warehouse')}
            className="w-full mt-5 py-2.5 px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <span>Buka Gudang & Meja Bar</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>

      {/* 4. Quick Modules Grid */}
      <section className="bg-white rounded-2xl p-5 md:p-6 border border-stone-200/90 shadow-[0_1px_4px_rgba(43,30,22,0.04)]">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-stone-900 tracking-tight">
              Akses Cepat Modul Kedai
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Pintasan cepat untuk alur kerja operasional harian
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <QuickActionTile
            icon={Clock}
            tone="bg-amber-500/10 text-amber-800 border-amber-200/60"
            title="Laporan Shift"
            subtitle="Pencatatan shift pagi & sore"
            onClick={() => onNavigate?.('shift')}
          />
          <QuickActionTile
            icon={CalendarCheck}
            tone="bg-blue-500/10 text-blue-800 border-blue-200/60"
            title="Rekap Harian"
            subtitle="Gabungan Shift 1 & 2 hari ini"
            onClick={() => onNavigate?.('daily')}
          />
          <QuickActionTile
            icon={Package}
            tone="bg-emerald-500/10 text-emerald-800 border-emerald-200/60"
            title="Gudang & Bar"
            subtitle="Mutasi & cek sisa bahan"
            onClick={() => onNavigate?.('warehouse')}
          />
          <QuickActionTile
            icon={CalendarDays}
            tone="bg-purple-500/10 text-purple-800 border-purple-200/60"
            title="Rekap Bulanan"
            subtitle={`Akumulasi ${model.monthLabel}`}
            onClick={() => onNavigate?.('monthly')}
          />

          {showFinance && (
            <>
              <QuickActionTile
                icon={TrendingUp}
                tone="bg-emerald-500/10 text-emerald-800 border-emerald-200/60"
                title="Laba Rugi"
                subtitle="Laba kotor & HPP aktual"
                onClick={() => onNavigate?.('finance')}
              />
              <QuickActionTile
                icon={Wallet}
                tone="bg-amber-500/10 text-amber-800 border-amber-200/60"
                title="Anggaran"
                subtitle="Rencana & realisasi biaya"
                onClick={() => onNavigate?.('budget')}
              />
            </>
          )}
        </div>
      </section>
    </div>
  )
}

function KpiCard({
  icon: Icon,
  tone,
  label,
  value,
  badge,
  badgeTone,
  detail,
}: {
  icon: LucideIcon
  tone: string
  label: string
  value: string
  badge: string
  badgeTone: string
  detail: string
}) {
  return (
    <div className="bg-white rounded-2xl p-4 md:p-5 border border-stone-200/90 shadow-[0_1px_4px_rgba(43,30,22,0.04)] flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shadow-2xs ${tone}`}>
            <Icon className="w-4 h-4" />
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badgeTone}`}>
            {badge}
          </span>
        </div>
        <p className="text-xs font-semibold text-stone-500">{label}</p>
        <p className="text-xl md:text-2xl font-black text-stone-900 mt-1 tracking-tight">
          {value}
        </p>
      </div>
      <p className="text-[11px] text-stone-500 mt-3 pt-2.5 border-t border-stone-100 leading-tight">
        {detail}
      </p>
    </div>
  )
}

function LegendItem({
  color,
  label,
  count,
  percent,
}: {
  color: string
  label: string
  count: number
  percent: number
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${color}`} />
        <span className="text-stone-700 text-xs font-medium truncate">{label}</span>
      </div>
      <div className="text-xs font-bold text-stone-900 shrink-0">
        {count} <span className="font-normal text-stone-400">({percent}%)</span>
      </div>
    </div>
  )
}

function QuickActionTile({
  icon: Icon,
  tone,
  title,
  subtitle,
  onClick,
}: {
  icon: LucideIcon
  tone: string
  title: string
  subtitle: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="p-4 rounded-xl border border-stone-200/80 bg-stone-50/50 hover:bg-stone-50 hover:border-amber-300 transition-all text-left flex flex-col justify-between cursor-pointer group shadow-2xs"
    >
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 border shadow-2xs ${tone} group-hover:scale-105 transition-transform`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-xs font-bold text-stone-900 group-hover:text-amber-900 transition-colors">
          {title}
        </p>
        <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
          {subtitle}
        </p>
      </div>
    </button>
  )
}
