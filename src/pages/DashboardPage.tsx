import { useEffect, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coffee,
  Database,
  Moon,
  Package,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'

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
import type { DashboardModel, TodayShiftStatus } from '../lib/dashboard/summary'
import type { PageId } from '../types/navigation'

interface DashboardPageProps {
  onNavigate?: (page: PageId) => void
  showFinance?: boolean
}

interface ChecklistItem {
  id: string
  text: string
  completed: boolean
}

const DEFAULT_BARISTA_CHECKLIST: ChecklistItem[] = [
  { id: '1', text: 'Cek kebersihan meja bar, porta filter & steam wand', completed: true },
  { id: '2', text: 'Cek stok biji kopi espresso & susu segar di kulkas bar', completed: true },
  { id: '3', text: 'Kalibrasi grinder pagi (dial-in rasa espresso & timbang yield)', completed: false },
  { id: '4', text: 'Catat stok bahan baku yang diambil dari gudang utama', completed: false },
  { id: '5', text: 'Hitung sisa fisik bahan baku bar saat closing shift', completed: false },
  { id: '6', text: 'Hitung setoran omzet kasir & submit Laporan Shift', completed: false },
]

function getShiftBadgeVariant(status: TodayShiftStatus['status']) {
  switch (status) {
    case 'SUBMITTED':
    case 'LOCKED':
      return 'good'
    case 'DRAFT':
      return 'warn'
    default:
      return 'neutral'
  }
}

function getShiftStatusLabel(status: TodayShiftStatus['status']) {
  switch (status) {
    case 'SUBMITTED':
      return 'Tersubmit'
    case 'LOCKED':
      return 'Terkunci'
    case 'DRAFT':
      return 'Draf Sedang Diisi'
    default:
      return 'Belum Dibuat'
  }
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { profile } = useAuth()
  const role = profile?.role ?? 'BARISTA'
  const isAdmin = role === 'ADMIN'

  const [model, setModel] = useState<DashboardModel | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() => {
    try {
      const saved = localStorage.getItem('rahardjo_barista_checklist')
      return saved ? JSON.parse(saved) : DEFAULT_BARISTA_CHECKLIST
    } catch {
      return DEFAULT_BARISTA_CHECKLIST
    }
  })

  function toggleChecklist(id: string) {
    setChecklist((prev) => {
      const updated = prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
      try {
        localStorage.setItem('rahardjo_barista_checklist', JSON.stringify(updated))
      } catch {
        // no-op
      }
      return updated
    })
  }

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
            <div key={i} className="h-32 rounded-2xl bg-[#E9DCCB]/40" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-64 rounded-2xl bg-[#E9DCCB]/40" />
          <div className="lg:col-span-5 h-64 rounded-2xl bg-[#E9DCCB]/40" />
        </div>
      </div>
    )
  }

  if (error || !model) {
    return (
      <Card className="p-6 border-[#F0BCB5] bg-[#F9DDD8]/30 text-[#8F2A1E]">
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5 text-[#8F2A1E]" />
          <CardTitle className="text-[#8F2A1E] text-sm">Gagal Memuat Beranda</CardTitle>
        </div>
        <p className="text-xs text-[#8F2A1E] mb-4">{error || 'Data dashboard tidak tersedia'}</p>
        <Button variant="destructive" size="sm" onClick={loadData}>
          Coba Muat Ulang
        </Button>
      </Card>
    )
  }

  // Stock summary data
  const totalItemCount = model.stock.totalItems
  const safeCount = model.stock.safeCount
  const restockCount = model.stock.needRestockCount
  const outCount = model.stock.outOfStockCount

  const safePct = totalItemCount > 0 ? ((safeCount / totalItemCount) * 100).toFixed(1) : '0'
  const restockPct = totalItemCount > 0 ? ((restockCount / totalItemCount) * 100).toFixed(1) : '0'
  const outPct = totalItemCount > 0 ? ((outCount / totalItemCount) * 100).toFixed(1) : '0'

  const donutData = [
    { name: 'Aman', value: safeCount, color: '#285A33' },
    { name: 'Perlu Restock', value: restockCount, color: '#B07335' },
    { name: 'Habis', value: outCount, color: '#8F2A1E' },
  ].filter((d) => d.value > 0)

  const shifts = model.todayShifts
  const shift1 = shifts.find((s) => s.shiftCode === 'SHIFT_1') || {
    shiftCode: 'SHIFT_1' as const,
    shiftName: 'Shift 1 (Pagi)',
    status: 'NOT_CREATED' as const,
    inchargeName: '—',
    submittedAt: null,
  }
  const shift2 = shifts.find((s) => s.shiftCode === 'SHIFT_2') || {
    shiftCode: 'SHIFT_2' as const,
    shiftName: 'Shift 2 (Sore - Malam)',
    status: 'NOT_CREATED' as const,
    inchargeName: '—',
    submittedAt: null,
  }

  const hasAlerts = model.usageAlerts.length > 0 || model.stockAlerts.length > 0
  const submittedShiftsCount = shifts.filter((s) => s.status === 'SUBMITTED' || s.status === 'LOCKED').length

  return (
    <div className="space-y-6 text-[#2A1A12]">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#F0E6D6]">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold tracking-tight text-[#2A1A12]">
            {isAdmin ? 'Beranda' : 'Beranda Operasional'}
          </h1>
          <p className="text-xs md:text-sm text-[#8A7766] mt-0.5">
            {isAdmin
              ? 'Ringkasan operasional dan omzet aktual Rahardjo Coffee'
              : 'Pusat kerja harian dan pemantauan stok meja bar'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[10px] border border-[#F0E6D6] bg-[#FFFDF8] text-xs font-medium text-[#2A1A12] shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-[#B07335]" />
            <span>{model.monthLabel}</span>
          </div>
        </div>
      </div>

      {/* ========================================================
          BARISTA VIEW
         ======================================================== */}
      {!isAdmin && (
        <div className="space-y-6">
          {/* Big CTA Hero Card for Barista */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#2B1B14] via-[#3A261C] to-[#4A3025] p-6 text-[#FFFDF8] shadow-md border border-[#2B1B14]">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#E9DCCB] text-xs font-semibold backdrop-blur-xs">
                  <Coffee className="w-3.5 h-3.5 text-[#B07335]" />
                  <span>Alur Kerja Harian Barista</span>
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#FFFDF8] tracking-tight">
                  Laporan Shift Operasional Bar
                </h2>
                <p className="text-xs sm:text-sm text-[#E9DCCB] leading-relaxed">
                  Catat bahan baku masuk dari gudang, kalibrasi grinder mesin kopi, sisa fisik meja bar, dan setoran omzet kasir shift Anda.
                </p>
              </div>

              <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => onNavigate?.('shift')}
                  className="shadow-sm font-semibold flex items-center justify-center gap-2 min-h-[48px] px-6 text-sm"
                >
                  <ClipboardList className="w-4 h-4" />
                  <span>Buka Formulir Laporan Shift</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* 3 Metric Cards for Barista */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#8A7766]">Total Bahan Baku</span>
                <Package className="w-4 h-4 text-[#B07335]" />
              </div>
              <div className="text-2xl font-bold font-mono text-[#2A1A12]">{totalItemCount}</div>
              <div className="text-[11px] text-[#8A7766] mt-1">Katalog bahan baku kedai</div>
            </Card>

            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#8A7766]">Stok Aman</span>
                <CheckCircle2 className="w-4 h-4 text-[#285A33]" />
              </div>
              <div className="text-2xl font-bold font-mono text-[#285A33]">{safeCount}</div>
              <div className="text-[11px] text-[#285A33] mt-1 font-medium">{safePct}% dalam batas aman</div>
            </Card>

            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#8A7766]">Perlu Restock / Habis</span>
                <AlertTriangle className="w-4 h-4 text-[#B07335]" />
              </div>
              <div className="text-2xl font-bold font-mono text-[#B07335]">
                {restockCount + outCount}
              </div>
              <div className="text-[11px] text-[#8A7766] mt-1">
                {restockCount} menipis, {outCount} habis
              </div>
            </Card>
          </div>

          {/* Today's Shifts & Checklist Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Status Shift Hari Ini */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-semibold text-[#2A1A12]">
                  Status Shift Hari Ini
                </h3>
                <span className="text-xs text-[#8A7766]">2 Shift per Hari</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Shift 1 Card */}
                <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#FBEBC2] text-[#6B4600] flex items-center justify-center">
                        <Sun className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#2A1A12]">Shift 1 (Pagi)</div>
                        <div className="text-[10px] text-[#8A7766]">07:00 – 15:00</div>
                      </div>
                    </div>
                    <Badge variant={getShiftBadgeVariant(shift1.status)}>
                      {getShiftStatusLabel(shift1.status)}
                    </Badge>
                  </div>

                  <div className="pt-2 border-t border-[#F0E6D6] text-xs space-y-1 text-[#6D503F]">
                    <div className="flex justify-between">
                      <span className="text-[#8A7766]">Barista:</span>
                      <span className="font-medium text-[#2A1A12]">{shift1.inchargeName}</span>
                    </div>
                    {shift1.submittedAt && (
                      <div className="flex justify-between">
                        <span className="text-[#8A7766]">Disubmit:</span>
                        <span className="font-mono text-[11px] text-[#2A1A12]">
                          {new Date(shift1.submittedAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          WIB
                        </span>
                      </div>
                    )}
                  </div>
                </Card>

                {/* Shift 2 Card */}
                <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#E9DCCB] text-[#2B1B14] flex items-center justify-center">
                        <Moon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#2A1A12]">Shift 2 (Sore)</div>
                        <div className="text-[10px] text-[#8A7766]">15:00 – 23:00</div>
                      </div>
                    </div>
                    <Badge variant={getShiftBadgeVariant(shift2.status)}>
                      {getShiftStatusLabel(shift2.status)}
                    </Badge>
                  </div>

                  <div className="pt-2 border-t border-[#F0E6D6] text-xs space-y-1 text-[#6D503F]">
                    <div className="flex justify-between">
                      <span className="text-[#8A7766]">Barista:</span>
                      <span className="font-medium text-[#2A1A12]">{shift2.inchargeName}</span>
                    </div>
                    {shift2.submittedAt && (
                      <div className="flex justify-between">
                        <span className="text-[#8A7766]">Disubmit:</span>
                        <span className="font-mono text-[11px] text-[#2A1A12]">
                          {new Date(shift2.submittedAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          WIB
                        </span>
                      </div>
                    )}
                  </div>
                </Card>
              </div>
            </div>

            {/* Right: Checklist Shift Barista */}
            <Card className="lg:col-span-6 flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Checklist Shift Barista</CardTitle>
                    <CardDescription>Panduan operasional buka dan tutup bar</CardDescription>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#F6EFE4] text-[#6D503F] border border-[#F0E6D6]">
                    {checklist.filter((c) => c.completed).length} / {checklist.length} Selesai
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {checklist.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-start gap-3 p-2.5 rounded-xl border border-[#F0E6D6] hover:bg-[#F6EFE4]/50 cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={item.completed}
                      onChange={() => toggleChecklist(item.id)}
                      className="mt-0.5 h-4 w-4 rounded text-[#B07335] focus:ring-[#B07335] cursor-pointer accent-[#B07335]"
                    />
                    <span
                      className={`text-xs leading-relaxed select-none ${
                        item.completed ? 'line-through text-[#8A7766]' : 'text-[#2A1A12] font-medium'
                      }`}
                    >
                      {item.text}
                    </span>
                  </label>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Operational Alerts & Stock Warnings */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Perhatian Bahan &amp; Kuota Pemakaian</CardTitle>
                  <CardDescription>Bahan baku yang menipis atau mendekati batas toleransi</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate?.('warehouse')}
                  className="text-xs font-semibold text-[#B07335] hover:text-[#9C632C]"
                >
                  Lihat Gudang
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-0">
              {!hasAlerts ? (
                <div className="py-8 text-center rounded-xl bg-[#E3F0E0]/30 border border-[#CEE4C9] p-4 text-[#285A33]">
                  <CheckCircle2 className="w-7 h-7 mx-auto mb-1.5 text-[#285A33]" />
                  <div className="text-xs font-bold">Semua Bahan Baku Aman</div>
                  <p className="text-[11px] text-[#285A33]/80 mt-0.5">
                    Tidak ada bahan baku yang berada di bawah stok minimum atau melebihi kuota bulanan.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {model.stockAlerts.map((sa) => (
                    <div
                      key={sa.itemId}
                      className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            sa.status === 'habis'
                              ? 'bg-[#F9DDD8] text-[#8F2A1E]'
                              : 'bg-[#FBEBC2] text-[#6B4600]'
                          }`}
                        >
                          <AlertTriangle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#2A1A12] truncate">{sa.itemName}</div>
                          <div className="text-[11px] text-[#8A7766]">
                            Sisa stok: {sa.totalStock.toLocaleString('id-ID')} {sa.baseUnit}
                          </div>
                        </div>
                      </div>
                      <Badge variant={sa.status === 'habis' ? 'destructive' : 'warning'}>
                        {sa.status === 'habis' ? 'Stok Habis' : 'Perlu Restock'}
                      </Badge>
                    </div>
                  ))}

                  {model.usageAlerts.map((ua) => (
                    <div
                      key={ua.itemId}
                      className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            ua.status === 'OVER_LIMIT'
                              ? 'bg-[#F9DDD8] text-[#8F2A1E]'
                              : 'bg-[#FBEBC2] text-[#6B4600]'
                          }`}
                        >
                          <AlertCircle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#2A1A12] truncate">{ua.itemName}</div>
                          <div className="text-[11px] text-[#8A7766]">
                            {ua.percentageOfLimit !== null ? `${ua.percentageOfLimit.toFixed(0)}%` : '0%'}{' '}
                            dari batas ({ua.totalUsage.toLocaleString('id-ID')} /{' '}
                            {ua.monthlyUsageLimit.toLocaleString('id-ID')} {ua.unitSymbol})
                          </div>
                        </div>
                      </div>
                      <Badge variant={ua.status === 'OVER_LIMIT' ? 'destructive' : 'warning'}>
                        {ua.status === 'OVER_LIMIT' ? 'Melebihi Kuota' : 'Mendekati Batas'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ========================================================
          ADMIN VIEW
         ======================================================== */}
      {isAdmin && (
        <div className="space-y-6">
          {/* Top 4 KPI Cards (Admin) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Pendapatan Bulan Berjalan */}
            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#8A7766]">Pendapatan Bulan Berjalan</span>
                <div className="p-1.5 rounded-lg bg-[#E3F0E0] text-[#285A33]">
                  <TrendingUp className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-[#2A1A12]">
                {formatRupiah(model.revenue)}
              </div>
              <div className="mt-2 text-[11px] text-[#8A7766]">
                {model.revenue === 0 ? (
                  <span>Belum ada setoran omzet shift yang tersubmit bulan ini.</span>
                ) : (
                  <span>Akumulasi omzet dari laporan shift tersubmit</span>
                )}
              </div>
            </Card>

            {/* Card 2: Total Item Bahan */}
            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#8A7766]">Total Bahan Baku</span>
                <div className="p-1.5 rounded-lg bg-[#F6EFE4] text-[#B07335]">
                  <Package className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-[#2A1A12]">
                {totalItemCount}
              </div>
              <div className="mt-2 text-[11px] text-[#8A7766]">
                Katalog aktif gudang utama &amp; meja bar
              </div>
            </Card>

            {/* Card 3: Perlu Restock & Habis */}
            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#8A7766]">Stok Perlu Perhatian</span>
                <div className="p-1.5 rounded-lg bg-[#FBEBC2] text-[#6B4600]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-[#B07335]">
                {restockCount + outCount}
              </div>
              <div className="mt-2 text-[11px] text-[#8A7766]">
                {restockCount} menipis · {outCount} stok habis
              </div>
            </Card>

            {/* Card 4: Status Shift Hari Ini */}
            <Card className="p-4 bg-[#FFFDF8] border border-[#F0E6D6] shadow-2xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-[#8A7766]">Laporan Shift Hari Ini</span>
                <div className="p-1.5 rounded-lg bg-[#E3F0E0] text-[#285A33]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tracking-tight text-[#2A1A12]">
                {submittedShiftsCount} / 2
              </div>
              <div className="mt-2 text-[11px] text-[#8A7766]">
                Shift resmi disubmit dan diverifikasi
              </div>
            </Card>
          </div>

          {/* Middle Row: Peringatan Operasional (7 cols) + Komposisi Stok (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Card: Peringatan & Notifikasi Nyata */}
            <Card className="lg:col-span-7 flex flex-col justify-between">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Peringatan Operasional &amp; Batas Kuota</CardTitle>
                  <CardDescription>Berdasarkan data stok gudang dan rekapitulasi pemakaian</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate?.('warehouse')}
                  className="text-xs font-semibold text-[#B07335] hover:text-[#9C632C]"
                >
                  Lihat Semua
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {!hasAlerts ? (
                  <div className="py-12 text-center rounded-xl bg-[#E3F0E0]/30 border border-[#CEE4C9] p-4 text-[#285A33]">
                    <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-[#285A33]" />
                    <div className="text-sm font-bold">Semua Stok &amp; Pemakaian Normal</div>
                    <p className="text-xs text-[#285A33]/80 mt-1 max-w-sm mx-auto">
                      Seluruh bahan baku berada dalam stok aman dan tidak ada pemakaian yang melampaui batas kuota bulanan.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {model.stockAlerts.map((sa) => (
                      <div
                        key={sa.itemId}
                        className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] flex items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              sa.status === 'habis'
                                ? 'bg-[#F9DDD8] text-[#8F2A1E]'
                                : 'bg-[#FBEBC2] text-[#6B4600]'
                            }`}
                          >
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#2A1A12] truncate">{sa.itemName}</div>
                            <div className="text-[11px] text-[#8A7766]">
                              Sisa stok fisik: {sa.totalStock.toLocaleString('id-ID')} {sa.baseUnit}
                            </div>
                          </div>
                        </div>
                        <Badge variant={sa.status === 'habis' ? 'destructive' : 'warning'}>
                          {sa.status === 'habis' ? 'Stok Habis' : 'Perlu Restock'}
                        </Badge>
                      </div>
                    ))}

                    {model.usageAlerts.map((ua) => (
                      <div
                        key={ua.itemId}
                        className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] flex items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              ua.status === 'OVER_LIMIT'
                                ? 'bg-[#F9DDD8] text-[#8F2A1E]'
                                : 'bg-[#FBEBC2] text-[#6B4600]'
                            }`}
                          >
                            <AlertCircle className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#2A1A12] truncate">{ua.itemName}</div>
                            <div className="text-[11px] text-[#8A7766]">
                              Pemakaian: {ua.totalUsage.toLocaleString('id-ID')} /{' '}
                              {ua.monthlyUsageLimit.toLocaleString('id-ID')} {ua.unitSymbol} (
                              {ua.percentageOfLimit !== null ? `${ua.percentageOfLimit.toFixed(1)}%` : '0%'})
                            </div>
                          </div>
                        </div>
                        <Badge variant={ua.status === 'OVER_LIMIT' ? 'destructive' : 'warning'}>
                          {ua.status === 'OVER_LIMIT' ? 'Melebihi Kuota' : 'Mendekati Batas'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Right Card: Komposisi Stok (Donut Chart) */}
            <Card className="lg:col-span-5 flex flex-col justify-between">
              <CardHeader className="pb-2">
                <CardTitle>Ringkasan Stok Bahan</CardTitle>
                <CardDescription>Komposisi status seluruh bahan baku</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
                {totalItemCount === 0 ? (
                  <div className="w-full py-12 text-center text-xs text-[#8A7766]">
                    Belum ada data saldo stok bahan di gudang.
                  </div>
                ) : (
                  <>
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
                        <span className="text-lg font-black font-mono text-[#2A1A12] leading-tight">
                          {totalItemCount}
                        </span>
                        <span className="text-[10px] text-[#8A7766] font-medium">Total Item</span>
                      </div>
                    </div>

                    <div className="space-y-2.5 flex-1 w-full pl-0 sm:pl-2">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#285A33] shrink-0" />
                          <span className="font-medium text-[#2A1A12]">Aman</span>
                        </div>
                        <span className="font-bold text-[#2A1A12]">
                          {safeCount}{' '}
                          <span className="text-[11px] text-[#8A7766] font-normal">({safePct}%)</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#B07335] shrink-0" />
                          <span className="font-medium text-[#2A1A12]">Perlu Restock</span>
                        </div>
                        <span className="font-bold text-[#2A1A12]">
                          {restockCount}{' '}
                          <span className="text-[11px] text-[#8A7766] font-normal">({restockPct}%)</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#8F2A1E] shrink-0" />
                          <span className="font-medium text-[#2A1A12]">Habis</span>
                        </div>
                        <span className="font-bold text-[#2A1A12]">
                          {outCount}{' '}
                          <span className="text-[11px] text-[#8A7766] font-normal">({outPct}%)</span>
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Bottom Row: Today's Shift Overview (7 cols) + Akses Cepat (5 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left: Status Laporan Shift Hari Ini */}
            <Card className="lg:col-span-7 flex flex-col justify-between">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Status Shift Hari Ini</CardTitle>
                  <CardDescription>Monitoring serah terima dan laporan kasir</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onNavigate?.('daily')}
                  className="text-xs font-semibold text-[#B07335] hover:text-[#9C632C]"
                >
                  Buka Rekap Harian
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0">
                {/* Shift 1 */}
                <div className="p-3.5 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sun className="w-4 h-4 text-[#B07335]" />
                      <span className="text-xs font-bold text-[#2A1A12]">Shift 1 (Pagi)</span>
                    </div>
                    <Badge variant={getShiftBadgeVariant(shift1.status)}>
                      {getShiftStatusLabel(shift1.status)}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-[#6D503F] space-y-0.5">
                    <div>Barista Jaga: <strong>{shift1.inchargeName}</strong></div>
                    <div>
                      {shift1.submittedAt
                        ? `Disubmit ${new Date(shift1.submittedAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })} WIB`
                        : 'Belum disubmit secara resmi'}
                    </div>
                  </div>
                </div>

                {/* Shift 2 */}
                <div className="p-3.5 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-[#2B1B14]" />
                      <span className="text-xs font-bold text-[#2A1A12]">Shift 2 (Sore)</span>
                    </div>
                    <Badge variant={getShiftBadgeVariant(shift2.status)}>
                      {getShiftStatusLabel(shift2.status)}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-[#6D503F] space-y-0.5">
                    <div>Barista Jaga: <strong>{shift2.inchargeName}</strong></div>
                    <div>
                      {shift2.submittedAt
                        ? `Disubmit ${new Date(shift2.submittedAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })} WIB`
                        : 'Belum disubmit secara resmi'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right: Akses Cepat Modul Utama */}
            <Card className="lg:col-span-5 flex flex-col justify-between">
              <CardHeader className="pb-2">
                <CardTitle>Akses Cepat Modul</CardTitle>
                <CardDescription>Pintasan navigasi yang sering digunakan</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 pt-0">
                <button
                  type="button"
                  onClick={() => onNavigate?.('daily')}
                  className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] hover:bg-[#F6EFE4] transition-all text-left group cursor-pointer shadow-2xs"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#FBEBC2] text-[#6B4600] flex items-center justify-center mb-2">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-[#2A1A12] group-hover:text-[#B07335]">
                    Laporan Harian
                  </div>
                  <div className="text-[10px] text-[#8A7766] mt-0.5">Rekap per shift</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate?.('warehouse')}
                  className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] hover:bg-[#F6EFE4] transition-all text-left group cursor-pointer shadow-2xs"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#E3F0E0] text-[#285A33] flex items-center justify-center mb-2">
                    <Package className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-[#2A1A12] group-hover:text-[#285A33]">
                    Gudang &amp; Stok
                  </div>
                  <div className="text-[10px] text-[#8A7766] mt-0.5">Transfer WH - Bar</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate?.('monthly')}
                  className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] hover:bg-[#F6EFE4] transition-all text-left group cursor-pointer shadow-2xs"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#F6EFE4] text-[#B07335] flex items-center justify-center mb-2">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-[#2A1A12] group-hover:text-[#B07335]">
                    Rekap Bulanan
                  </div>
                  <div className="text-[10px] text-[#8A7766] mt-0.5">Batas &amp; Kuota HPP</div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate?.('master')}
                  className="p-3 rounded-xl border border-[#F0E6D6] bg-[#FFFDF8] hover:bg-[#F6EFE4] transition-all text-left group cursor-pointer shadow-2xs"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#E9DCCB] text-[#2B1B14] flex items-center justify-center mb-2">
                    <Database className="w-4 h-4" />
                  </div>
                  <div className="text-xs font-bold text-[#2A1A12] group-hover:text-[#2B1B14]">
                    Master Data
                  </div>
                  <div className="text-[10px] text-[#8A7766] mt-0.5">Item &amp; Konversi</div>
                </button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
