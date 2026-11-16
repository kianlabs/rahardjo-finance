import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { DailyDatePicker } from '../components/daily/DailyDatePicker';
import { ShiftStatusCard } from '../components/daily/ShiftStatusCard';
import { DailyDraftAlert } from '../components/daily/DailyDraftAlert';
import { DailyItemTable } from '../components/daily/DailyItemTable';
import { DailyShiftNotesCard } from '../components/daily/DailyShiftNotesCard';
import { DailyRevenueCard } from '../components/daily/DailyRevenueCard';
import { fetchDailyReportData } from '../lib/data/dailyReport';
import { getTodayDateString, type DailyReportAggregate } from '../lib/daily/aggregate';
import type { DailyRevenueSummary } from '../lib/daily/revenue';
interface DailyReportPageProps {
  showRevenue: boolean;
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
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl md:text-2xl font-bold text-coffee-950">Laporan Harian</h1>
        <p className="text-xs md:text-sm text-coffee-700 mt-1">
          Rekapitulasi inventaris dan status operasional gabungan Shift 1 &amp; Shift 2.
        </p>
      </header>
      <DailyDatePicker value={selectedDate} onChange={setSelectedDate} disabled={isLoading} />
      {errorMessage && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs md:text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}
      {isLoading && (
        <div className="p-8 text-center bg-cream-50 border border-cream-200 rounded-xl text-coffee-700 text-xs">
          Memuat rekapitulasi harian...
        </div>
      )}
      {!isLoading && reportData && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ShiftStatusCard summary={reportData.shifts.SHIFT_1} />
            <ShiftStatusCard summary={reportData.shifts.SHIFT_2} />
          </div>
          <DailyDraftAlert draftShiftCodes={reportData.draftShiftCodes} />
          <DailyItemTable items={reportData.items} />
          <DailyShiftNotesCard shifts={reportData.shifts} />
          <DailyRevenueCard showRevenue={showRevenue} revenue={revenue} />
        </>
      )}
    </div>
  );
}
