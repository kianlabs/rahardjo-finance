import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coffee,
  FileEdit,
  Lock,
  Moon,
  Sun,
  TrendingUp,
  User,
} from 'lucide-react';
import { DailyDatePicker } from '../components/daily/DailyDatePicker';
import { DailyDraftAlert } from '../components/daily/DailyDraftAlert';
import { DailyItemTable } from '../components/daily/DailyItemTable';
import { DailyShiftNotesCard } from '../components/daily/DailyShiftNotesCard';
import { DailyRevenueCard } from '../components/daily/DailyRevenueCard';
import { fetchDailyReportData } from '../lib/data/dailyReport';
import {
  getTodayDateString,
  type DailyReportAggregate,
  type ShiftCode,
  type ShiftStatus,
  type ShiftSummary,
} from '../lib/daily/aggregate';
import { formatRupiah, type DailyRevenueSummary, type ShiftRevenueSummary } from '../lib/daily/revenue';

interface DailyReportPageProps {
  showRevenue: boolean;
}

const statusBadgeConfig: Record<
  ShiftStatus,
  { label: string; bgClass: string; icon: typeof CheckCircle2 }
> = {
  NOT_CREATED: {
    label: 'Belum Dibuat',
    bgClass: 'bg-cream-100 text-coffee-800 border-cream-200',
    icon: Clock,
  },
  DRAFT: {
    label: 'Draf Berjalan',
    bgClass: 'bg-amber-100 text-amber-800 border-amber-300',
    icon: FileEdit,
  },
  SUBMITTED: {
    label: 'Tersubmit Resmi',
    bgClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    icon: CheckCircle2,
  },
  LOCKED: {
    label: 'Terkunci',
    bgClass: 'bg-blue-100 text-blue-800 border-blue-300',
    icon: Lock,
  },
};

interface ShiftComparisonCardProps {
  shiftCode: ShiftCode;
  summary?: ShiftSummary;
  revenueSummary?: ShiftRevenueSummary;
  showRevenue: boolean;
}

function ShiftComparisonCard({
  shiftCode,
  summary,
  revenueSummary,
  showRevenue,
}: ShiftComparisonCardProps) {
  const isShift1 = shiftCode === 'SHIFT_1';
  const Icon = isShift1 ? Sun : Moon;
  const status = summary?.status ?? 'NOT_CREATED';
  const statusConfig = statusBadgeConfig[status];
  const StatusIcon = statusConfig.icon;

  return (
    <div
      className={`rounded-2xl border transition-all p-5 shadow-xs space-y-4 ${
        isShift1
          ? 'bg-gradient-to-br from-amber-50/70 via-white to-amber-50/30 border-amber-200/80 hover:border-amber-300'
          : 'bg-gradient-to-br from-indigo-50/70 via-white to-indigo-50/30 border-indigo-200/80 hover:border-indigo-300'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-cream-200">
        <div className="flex items-center gap-3">
          <div
            className={`p-2.5 rounded-xl ${
              isShift1
                ? 'bg-amber-500 text-coffee-950 shadow-xs'
                : 'bg-indigo-600 text-white shadow-xs'
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-coffee-950">
                {isShift1 ? 'Shift 1 (Pagi)' : 'Shift 2 (Sore / Malam)'}
              </h3>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-cream-200 text-coffee-700">
                {isShift1 ? '07:00 – 15:00' : '15:00 – 23:00'}
              </span>
            </div>
            <p className="text-xs text-coffee-600 mt-0.5">
              {isShift1 ? 'Buka bar, cek stok awal & kalibrasi pagi' : 'Operasional sore & penutupan kasir malam'}
            </p>
          </div>
        </div>

        {/* Status Badge */}
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-full border shadow-2xs ${statusConfig.bgClass}`}
        >
          <StatusIcon className="w-3.5 h-3.5" />
          {statusConfig.label}
        </span>
      </div>

      {/* Barista Incharge */}
      <div className="flex items-center justify-between p-3 rounded-xl bg-white/80 border border-cream-200 text-xs">
        <div className="flex items-center gap-2 text-coffee-800">
          <div className="w-6 h-6 rounded-full bg-cream-200 text-coffee-900 flex items-center justify-center font-bold text-[10px]">
            <User className="w-3.5 h-3.5 text-coffee-700" />
          </div>
          <span className="text-coffee-600">Barista Jaga:</span>
          <span className="font-bold text-coffee-950">
            {summary?.inchargeName || 'Belum ada data'}
          </span>
        </div>

        {summary?.submittedAt && (
          <span className="text-[10px] text-coffee-500 font-medium">
            Disubmit: {new Date(summary.submittedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
          </span>
        )}
      </div>

      {/* Revenue Section if permitted */}
      {showRevenue && (
        <div className="p-3.5 rounded-xl bg-coffee-900 text-cream-50 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-[10px] uppercase font-bold text-cream-300 tracking-wider block">
              Setoran Omzet Kasir
            </span>
            <div className="text-lg font-black text-white mt-0.5">
              {revenueSummary?.amount !== null && revenueSummary?.amount !== undefined
                ? formatRupiah(revenueSummary.amount)
                : '—'}
            </div>
          </div>
          {revenueSummary?.isDraft && (
            <span className="text-[10px] font-semibold bg-amber-400 text-coffee-950 px-2.5 py-0.5 rounded-full">
              Draf Belum Final
            </span>
          )}
          {revenueSummary?.amount !== null && !revenueSummary?.isDraft && (
            <span className="text-[10px] font-semibold bg-emerald-500 text-white px-2.5 py-0.5 rounded-full">
              Final Terverifikasi
            </span>
          )}
        </div>
      )}

      {/* Barista Notes Snippet */}
      {summary?.notes ? (
        <div className="p-3 rounded-xl bg-cream-50/70 border border-cream-200 text-xs text-coffee-800 space-y-1">
          <span className="text-[10px] font-bold text-coffee-600 uppercase tracking-wider block">
            Catatan Operasional Barista:
          </span>
          <p className="italic text-coffee-900">&ldquo;{summary.notes}&rdquo;</p>
        </div>
      ) : (
        <p className="text-[11px] text-coffee-500 italic px-1">Tidak ada catatan operasional khusus.</p>
      )}
    </div>
  );
}

export function DailyReportPage({ showRevenue }: DailyReportPageProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString);
  const [reportData, setReportData] = useState<DailyReportAggregate | null>(null);
  const [revenue, setRevenue] = useState<DailyRevenueSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;
    async function loadData() {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await fetchDailyReportData(selectedDate, { includeRevenue: showRevenue });
      if (isCancelled) return;
      if (!res.success) {
        setErrorMessage(res.error);
        setReportData(null);
        setRevenue(null);
      } else {
        setReportData(res.data);
        setRevenue(res.revenue);
      }
      setIsLoading(false);
    }
    void loadData();
    return () => {
      isCancelled = true;
    };
  }, [selectedDate, showRevenue]);

  // Aggregated totals
  const totalSold = useMemo(
    () => Math.round((reportData?.items.reduce((sum, it) => sum + it.soldQty, 0) || 0) * 1000) / 1000,
    [reportData]
  );
  const totalCalibration = useMemo(
    () => Math.round((reportData?.items.reduce((sum, it) => sum + it.calibrationQty, 0) || 0) * 1000) / 1000,
    [reportData]
  );
  const totalWaste = useMemo(
    () => Math.round((reportData?.items.reduce((sum, it) => sum + it.wasteQty, 0) || 0) * 1000) / 1000,
    [reportData]
  );
  const mismatchItems = useMemo(
    () => reportData?.items.filter((it) => it.hasMismatch) || [],
    [reportData]
  );
  const hasMismatch = mismatchItems.length > 0;

  const s1Revenue = revenue?.shifts.find((s) => s.shiftCode === 'SHIFT_1');
  const s2Revenue = revenue?.shifts.find((s) => s.shiftCode === 'SHIFT_2');

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Hero Header */}
      <div className="bg-gradient-to-r from-coffee-950 via-coffee-900 to-coffee-800 p-6 rounded-3xl text-cream-50 shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-cream-200 text-xs font-semibold backdrop-blur-xs mb-2">
              <TrendingUp className="w-3.5 h-3.5 text-amber-300" />
              <span>Monitoring Operasional Harian</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Rekap Laporan Harian (Daily Report)
            </h2>
            <p className="text-xs sm:text-sm text-cream-200 mt-1 max-w-2xl">
              Perbandingan komparatif Shift 1 (Pagi) vs Shift 2 (Malam), sinkronisasi serah terima stok meja bar, dan ringkasan total omzet kedai.
            </p>
          </div>
        </div>
      </div>

      {/* Date Picker */}
      <DailyDatePicker value={selectedDate} onChange={setSelectedDate} disabled={isLoading} />

      {/* Error state */}
      {errorMessage && (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 text-red-900 rounded-2xl text-xs md:text-sm shadow-xs">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          <span className="font-semibold">{errorMessage}</span>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="p-16 text-center bg-cream-50/70 border border-cream-200 rounded-2xl text-coffee-800 text-sm space-y-2">
          <Coffee className="w-8 h-8 text-coffee-600 mx-auto animate-bounce" />
          <div className="font-bold text-coffee-950">Memuat rekapitulasi harian...</div>
          <p className="text-xs text-coffee-600">Mengagregasi data shift dan menghitung serah terima stok</p>
        </div>
      )}

      {!isLoading && reportData && (
        <>
          {/* 1. CLEAN SHIFT COMPARISON CARDS (Shift 1 vs Shift 2 Side-by-Side Summary) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-coffee-950 uppercase tracking-wide flex items-center gap-2">
                <Coffee className="w-4 h-4 text-amber-700" />
                Perbandingan Antar-Shift (Shift 1 vs Shift 2)
              </h2>
              <span className="text-xs text-coffee-600 font-medium">Buka Bar vs Tutup Bar</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ShiftComparisonCard
                shiftCode="SHIFT_1"
                summary={reportData.shifts.SHIFT_1}
                revenueSummary={s1Revenue}
                showRevenue={showRevenue}
              />
              <ShiftComparisonCard
                shiftCode="SHIFT_2"
                summary={reportData.shifts.SHIFT_2}
                revenueSummary={s2Revenue}
                showRevenue={showRevenue}
              />
            </div>
          </div>

          {/* 2. CLEAN TOTAL AGGREGATION CARD (Ringkasan Harian Gabungan) */}
          <div className="bg-gradient-to-br from-coffee-900 via-coffee-950 to-coffee-900 text-cream-50 p-5 sm:p-6 rounded-3xl shadow-md space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div>
                <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider block">
                  Agregasi Total Harian
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                  Ringkasan Konsolidasi Operasional &amp; Keuangan
                </h3>
              </div>

              {/* Serah Terima Status Pill */}
              <div>
                {hasMismatch ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/20 text-red-200 border border-red-400/40 text-xs font-bold">
                    <AlertTriangle className="w-4 h-4 text-red-400" />
                    Ada Selisih Serah Terima ({mismatchItems.length} Bahan)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Serah Terima Sinkron 100%
                  </span>
                )}
              </div>
            </div>

            {/* Aggregated KPI Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {/* Total Omzet (if showRevenue) */}
              {showRevenue && (
                <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs border border-white/10 space-y-1">
                  <span className="text-[11px] font-semibold text-cream-200 block">
                    Total Omzet Bersih Harian
                  </span>
                  <div className="text-xl sm:text-2xl font-black text-amber-400">
                    {revenue ? formatRupiah(revenue.totalFinal) : '—'}
                  </div>
                  <p className="text-[10px] text-cream-300">
                    Shift 1: {s1Revenue?.amount ? formatRupiah(s1Revenue.amount) : '0'} + Shift 2:{' '}
                    {s2Revenue?.amount ? formatRupiah(s2Revenue.amount) : '0'}
                  </p>
                </div>
              )}

              {/* Total Pemakaian Bahan */}
              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs border border-white/10 space-y-1">
                <span className="text-[11px] font-semibold text-cream-200 block">
                  Total Pemakaian Terjual
                </span>
                <div className="text-xl sm:text-2xl font-black text-white">
                  {totalSold}
                </div>
                <p className="text-[10px] text-cream-300">Akumulasi bahan baku menu terjual</p>
              </div>

              {/* Total Kalibrasi Mesin Kopi */}
              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs border border-white/10 space-y-1">
                <span className="text-[11px] font-semibold text-cream-200 block">
                  Total Kalibrasi Mesin Kopi
                </span>
                <div className="text-xl sm:text-2xl font-black text-white">
                  {totalCalibration}
                </div>
                <p className="text-[10px] text-cream-300">Akumulasi gram dial-in grinder kopi</p>
              </div>

              {/* Total Tumpah / Kedaluwarsa */}
              <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-xs border border-white/10 space-y-1">
                <span className="text-[11px] font-semibold text-cream-200 block">
                  Total Tumpah / Kedaluwarsa
                </span>
                <div className="text-xl sm:text-2xl font-black text-white">
                  {totalWaste}
                </div>
                <p className="text-[10px] text-cream-300">Bahan rusak, basi &amp; tumpah di bar</p>
              </div>
            </div>
          </div>

          {/* Draft Alert if any */}
          <DailyDraftAlert draftShiftCodes={reportData.draftShiftCodes} />

          {/* 3. ITEM STOCKS TABLE */}
          <DailyItemTable items={reportData.items} />

          {/* 4. SHIFT NOTES */}
          <DailyShiftNotesCard shifts={reportData.shifts} />

          {/* 5. REVENUE DETAIL CARD (For Admin / Owner) */}
          <DailyRevenueCard showRevenue={showRevenue} revenue={revenue} />
        </>
      )}
    </div>
  );
}
