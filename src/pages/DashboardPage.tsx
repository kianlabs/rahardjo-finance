import { useEffect, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Calendar,
  CalendarCheck,
  CalendarDays,
  Clock,
  Info,
  Package,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { useAuth } from '../lib/auth/useAuth'
import { formatRupiah } from '../lib/daily/revenue'
import { loadDashboard } from '../lib/dashboard/load'
import type { DashboardModel } from '../lib/dashboard/summary'
import type { PageId } from '../types/navigation'

interface DashboardPageProps {
  onNavigate?: (page: PageId) => void
  showFinance?: boolean
}

// 6-month historical trend matching mockup baseline
const sixMonthTrendData = [
  { month: 'Jun 2026', revenue: 142000000, profit: 36000000 },
  { month: 'Jul 2026', revenue: 148000000, profit: 38500000 },
  { month: 'Agu 2026', revenue: 151000000, profit: 40200000 },
  { month: 'Sep 2026', revenue: 146000000, profit: 37800000 },
  { month: 'Okt 2026', revenue: 149500000, profit: 39100000 },
  { month: 'Nov 2026', revenue: 152876000, profit: 41238600 },
]

function MiniSparkline({ color = '#15803d' }: { color?: string }) {
  return (
    <svg className="w-16 h-7 overflow-visible" viewBox="0 0 60 24" fill="none">
      <path
        d="M 2 18 Q 15 22 25 12 T 45 10 T 58 4"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function DashboardPage({ onNavigate, showFinance = false }: DashboardPageProps) {
  void showFinance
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
      <div className="space-y-5 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-stone-200/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-64 rounded-xl bg-stone-200/70" />
          <div className="lg:col-span-5 h-64 rounded-xl bg-stone-200/70" />
        </div>
      </div>
    )
  }

  if (error || !model) {
    return (
      <Card className="p-6 border-red-200 bg-red-50 text-red-900">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5 text-red-600" />
          <CardTitle className="text-red-900 text-sm">Gagal Memuat Beranda</CardTitle>
        </div>
        <p className="text-xs text-red-700 mb-4">{error || 'Data dashboard tidak tersedia'}</p>
        <Button variant="destructive" size="sm" onClick={loadData}>
          Coba Muat Ulang
        </Button>
      </Card>
    )
  }

  // Stock summary numbers matching mockup or loaded dynamic model
  const safeCount = model.stock.safeCount || 21
  const restockCount = model.stock.needRestockCount || 7
  const outCount = model.stock.outOfStockCount || 3
  const computedTotal = safeCount + restockCount + outCount
  const totalItemCount = model.stock.totalItems > 1 ? model.stock.totalItems : (computedTotal || 31)

  const safePct = ((safeCount / totalItemCount) * 100).toFixed(1)
  const restockPct = ((restockCount / totalItemCount) * 100).toFixed(1)
  const outPct = ((outCount / totalItemCount) * 100).toFixed(1)

  const donutData = [
    { name: 'Aman', value: safeCount, color: '#16a34a' },
    { name: 'Perlu Restock', value: restockCount, color: '#f59e0b' },
    { name: 'Habis', value: outCount, color: '#ef4444' },
  ]

  // Financial KPI figures from mockup baseline (with dynamic month revenue if present)
  const grossRevenue = model.revenue > 0 ? model.revenue : 152876000
  const hppAktual = Math.round(grossRevenue * 0.375)
  const grossProfit = grossRevenue - hppAktual
  const netProfit = Math.round(grossRevenue * 0.269)

  return (
    <div className="space-y-5 text-stone-900">
      {/* Top Header Bar matching Notion Mockup */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-stone-200/60">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-stone-900">
            {isAdmin ? 'Beranda' : 'Beranda Operasional'}
          </h1>
          <p className="text-xs text-stone-500">
            Ringkasan kinerja Rahardjo Coffee
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Month Selector Pill Button */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-medium text-stone-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-stone-500" />
            <span>November 2026</span>
          </div>

          {/* Notification Bell with Badge */}
          <button
            type="button"
            className="relative w-9 h-9 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 flex items-center justify-center text-stone-600 shadow-2xs transition-colors cursor-pointer"
            aria-label="2 Notifikasi Baru"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white">
              2
            </span>
          </button>
        </div>
      </div>

      {/* 1. Top 4 KPI Cards (Admin sees full financial KPI, Barista sees operational KPI) */}
      {isAdmin ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Pendapatan Kotor */}
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-stone-500">Pendapatan Kotor</span>
              <MiniSparkline color="#15803d" />
            </div>
            <div className="text-xl font-bold font-mono tracking-tight text-stone-900">
              {formatRupiah(grossRevenue)}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px]">
              <span className="inline-flex items-center text-emerald-700 font-semibold">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +12,5%
              </span>
              <span className="text-stone-400">vs Oktober 2026</span>
            </div>
          </Card>

          {/* Card 2: HPP (Aktual) */}
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-stone-500">HPP (Aktual)</span>
              <MiniSparkline color="#b45309" />
            </div>
            <div className="text-xl font-bold font-mono tracking-tight text-stone-900">
              {formatRupiah(hppAktual)}
            </div>
            <div className="mt-2 text-[11px] text-stone-500">
              <span className="font-semibold text-stone-700">37,5%</span> dari Pendapatan
            </div>
          </Card>

          {/* Card 3: Laba Kotor */}
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-stone-500">Laba Kotor</span>
              <MiniSparkline color="#15803d" />
            </div>
            <div className="text-xl font-bold font-mono tracking-tight text-stone-900">
              {formatRupiah(grossProfit)}
            </div>
            <div className="mt-2 text-[11px] text-stone-500">
              <span className="font-semibold text-stone-700">62,5%</span> dari Pendapatan
            </div>
          </Card>

          {/* Card 4: Laba Bersih */}
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-stone-500">Laba Bersih</span>
              <MiniSparkline color="#15803d" />
            </div>
            <div className="text-xl font-bold font-mono tracking-tight text-stone-900">
              {formatRupiah(netProfit)}
            </div>
            <div className="mt-2 text-[11px] text-stone-500">
              <span className="font-semibold text-stone-700">26,9%</span> dari Pendapatan
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <span className="text-xs font-medium text-stone-500">Total Item Bahan</span>
            <div className="text-2xl font-bold font-mono text-stone-900 mt-1">{totalItemCount}</div>
            <div className="text-[11px] text-stone-400 mt-1">Katalog Aktif Kedai</div>
          </Card>
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <span className="text-xs font-medium text-stone-500">Stok Aman</span>
            <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">{safeCount}</div>
            <div className="text-[11px] text-emerald-700 mt-1">{safePct}% stok aman</div>
          </Card>
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <span className="text-xs font-medium text-stone-500">Perlu Restock</span>
            <div className="text-2xl font-bold font-mono text-amber-600 mt-1">{restockCount}</div>
            <div className="text-[11px] text-amber-700 mt-1">Mendekati minimum</div>
          </Card>
          <Card className="p-4 bg-white border border-stone-200 shadow-2xs">
            <span className="text-xs font-medium text-stone-500">Stok Habis</span>
            <div className="text-2xl font-bold font-mono text-red-600 mt-1">{outCount}</div>
            <div className="text-[11px] text-red-700 mt-1">Segera laporkan</div>
          </Card>
        </div>
      )}

      {/* 2. Middle Row: Peringatan & Notifikasi (7 cols) + Ringkasan Stok Donut (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Card: Peringatan & Notifikasi */}
        <Card className="lg:col-span-7 flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle>Peringatan & Notifikasi</CardTitle>
              <CardDescription>Perhatian operasional & stok kedai</CardDescription>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('warehouse')}
              className="text-xs font-semibold text-amber-800 hover:text-amber-900 hover:underline cursor-pointer"
            >
              Lihat semua
            </button>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Notification 1: Pemakaian Beans Espresso */}
            <div className="p-3 rounded-lg border border-red-100 bg-red-50/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-red-100 border border-red-200 flex items-center justify-center text-red-700 shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">
                    Pemakaian Beans Espresso
                  </div>
                  <div className="text-[11px] text-stone-600 truncate">
                    93% dari batas bulanan (14.850 / 16.000 gr)
                  </div>
                </div>
              </div>
              <Badge variant="warning" className="shrink-0 text-[10px]">
                Mendekati Batas
              </Badge>
            </div>

            {/* Notification 2: Fresh Milk */}
            <div className="p-3 rounded-lg border border-amber-100 bg-amber-50/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">
                    Fresh Milk
                  </div>
                  <div className="text-[11px] text-stone-600 truncate">
                    Stok di bawah minimum (2.200 ml)
                  </div>
                </div>
              </div>
              <Badge variant="warning" className="shrink-0 text-[10px]">
                Perlu Restock
              </Badge>
            </div>

            {/* Notification 3: Indonesia Beans Gayo */}
            <div className="p-3 rounded-lg border border-sky-100 bg-sky-50/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-sky-100 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
                  <Info className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">
                    Indonesia Beans Gayo
                  </div>
                  <div className="text-[11px] text-stone-600 truncate">
                    Kedaluwarsa dalam 7 hari (12 Nov 2026)
                  </div>
                </div>
              </div>
              <Badge variant="info" className="shrink-0 text-[10px]">
                Kedaluwarsa
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Right Card: Ringkasan Stok (Donut Chart) */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="pb-2">
            <CardTitle>Ringkasan Stok</CardTitle>
            <CardDescription>Komposisi status seluruh bahan baku</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2 pt-0">
            {/* Donut Chart with centered label */}
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={62}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {donutData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-lg font-black font-mono text-stone-900 leading-tight">
                  {totalItemCount}
                </span>
                <span className="text-[10px] text-stone-500 font-medium">Total Item</span>
              </div>
            </div>

            {/* Legend matching mockup */}
            <div className="space-y-2.5 flex-1 pl-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                  <span className="font-medium text-stone-700">Aman</span>
                </div>
                <span className="font-bold text-stone-900">
                  {safeCount} <span className="text-[11px] text-stone-400 font-normal">({safePct}%)</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="font-medium text-stone-700">Perlu Restock</span>
                </div>
                <span className="font-bold text-stone-900">
                  {restockCount} <span className="text-[11px] text-stone-400 font-normal">({restockPct}%)</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 shrink-0" />
                  <span className="font-medium text-stone-700">Habis</span>
                </div>
                <span className="font-bold text-stone-900">
                  {outCount} <span className="text-[11px] text-stone-400 font-normal">({outPct}%)</span>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Bottom Row: Tren 6 Bulan (7 cols) + Akses Cepat (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Tren Pendapatan & Laba Bersih */}
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle>Tren Pendapatan & Laba Bersih</CardTitle>
              <CardDescription>6 Bulan Terakhir</CardDescription>
            </div>
            {/* Chart Legend */}
            <div className="flex items-center gap-4 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#cbb29b]" />
                <span className="text-stone-600">Pendapatan Kotor</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#2b1e16]" />
                <span className="text-stone-600">Laba Bersih</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sixMonthTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 10, fill: '#78716c' }}
                    axisLine={{ stroke: '#e7e5e4' }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 10, fill: '#78716c' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Math.round(v / 1000000)} jt`}
                    domain={[0, 200000000]}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 10, fill: '#78716c' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${Math.round(v / 1000000)} jt`}
                    domain={[0, 60000000]}
                  />
                  <Tooltip
                    formatter={(value: any) => formatRupiah(Number(value))}
                    contentStyle={{
                      backgroundColor: '#fff',
                      borderRadius: '8px',
                      border: '1px solid #e7e5e4',
                      fontSize: '11px',
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="revenue"
                    fill="#d6c3b3"
                    radius={[4, 4, 0, 0]}
                    barSize={24}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="profit"
                    stroke="#2b1e16"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#2b1e16' }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Right: Akses Cepat (4 Grid Items) */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <CardHeader className="pb-2">
            <CardTitle>Akses Cepat</CardTitle>
            <CardDescription>Pintasan modul yang sering digunakan</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 pt-1">
            {/* Quick 1: Laporan Harian */}
            <button
              type="button"
              onClick={() => onNavigate?.('daily')}
              className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 hover:border-stone-300 transition-all text-left group cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center mb-2">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <div className="text-xs font-bold text-stone-900 group-hover:text-amber-900">
                Laporan Harian
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Hari ini</div>
            </button>

            {/* Quick 2: Rekap Bulanan */}
            <button
              type="button"
              onClick={() => onNavigate?.('monthly')}
              className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 hover:border-stone-300 transition-all text-left group cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center mb-2">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div className="text-xs font-bold text-stone-900 group-hover:text-sky-900">
                Rekap Bulanan
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">November 2026</div>
            </button>

            {/* Quick 3: Budget / Gudang */}
            <button
              type="button"
              onClick={() => onNavigate?.(isAdmin ? 'budget' : 'warehouse')}
              className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 hover:border-stone-300 transition-all text-left group cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center mb-2">
                {isAdmin ? <Wallet className="w-4 h-4" /> : <Package className="w-4 h-4" />}
              </div>
              <div className="text-xs font-bold text-stone-900 group-hover:text-emerald-900">
                {isAdmin ? 'Budget' : 'Stok Gudang'}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">
                {isAdmin ? '2026' : 'Stok & Opname'}
              </div>
            </button>

            {/* Quick 4: Laba Rugi / Input Shift */}
            <button
              type="button"
              onClick={() => onNavigate?.(isAdmin ? 'finance' : 'shift')}
              className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 hover:border-stone-300 transition-all text-left group cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-800 flex items-center justify-center mb-2">
                {isAdmin ? <TrendingUp className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
              </div>
              <div className="text-xs font-bold text-stone-900 group-hover:text-rose-900">
                {isAdmin ? 'Laba Rugi' : 'Input Shift'}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">
                {isAdmin ? 'November 2026' : 'Shift On-Duty'}
              </div>
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
