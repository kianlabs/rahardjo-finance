import { supabase } from '../supabase'
import { getTodayDateString } from '../daily/aggregate'
import { fetchMonthlyItemsWithMeta, fetchMonthlyShiftLines } from '../data/monthlyRecap'
import { fetchWarehouseStock } from '../data/stock'
import { aggregateMonthlyUsage } from '../monthly/aggregate'
import { getCurrentYearMonth, getMonthDateRange, getPreviousYearMonth } from '../monthly/dateUtils'
import { groupStockBalances } from '../warehouse/mapStock'
import { buildDashboardModel, type DashboardModel, type TodayShiftStatus } from './summary'

export interface DashboardLoadResult {
  data: DashboardModel | null
  error: string | null
}

async function fetchTodayShifts(today: string): Promise<TodayShiftStatus[]> {
  try {
    const [{ data: shifts }, { data: reports }] = await Promise.all([
      supabase.from('shifts').select('id, code, name').order('code'),
      supabase
        .from('shift_reports')
        .select('id, shift_id, incharge_id, status, submitted_at')
        .eq('report_date', today),
    ])
    const shiftList = (shifts ?? []) as { id: string; code: string; name: string }[]


    const inchargeIds = Array.from(
      new Set(
        (reports ?? [])
          .map((r: { incharge_id: string | null }) => r.incharge_id)
          .filter((id): id is string => Boolean(id))
      )
    )

    const profileMap = new Map<string, string>()
    if (inchargeIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', inchargeIds)
      for (const p of (profiles ?? []) as { id: string; full_name: string | null }[]) {
        if (p.full_name) profileMap.set(p.id, p.full_name)
      }
    }

    const result: TodayShiftStatus[] = [
      {
        shiftCode: 'SHIFT_1',
        shiftName: 'Shift 1 (Pagi)',
        status: 'NOT_CREATED',
        inchargeName: '—',
        submittedAt: null,
      },
      {
        shiftCode: 'SHIFT_2',
        shiftName: 'Shift 2 (Sore - Malam)',
        status: 'NOT_CREATED',
        inchargeName: '—',
        submittedAt: null,
      },
    ]

    for (const s of shiftList) {
      const code = s.code as 'SHIFT_1' | 'SHIFT_2'
      if (code !== 'SHIFT_1' && code !== 'SHIFT_2') continue
      const target = result.find((r) => r.shiftCode === code)
      if (!target) continue
      if (s.name) target.shiftName = s.name
      const report = (reports ?? []).find(
        (r: { shift_id: string; status: 'DRAFT' | 'SUBMITTED' | 'LOCKED'; incharge_id: string | null; submitted_at: string | null }) =>
          r.shift_id === s.id
      )
      if (report) {
        target.status = report.status
        target.inchargeName = report.incharge_id ? profileMap.get(report.incharge_id) ?? '—' : '—'
        target.submittedAt = report.submitted_at
      }
    }

    return result
  } catch {
    return [
      {
        shiftCode: 'SHIFT_1',
        shiftName: 'Shift 1 (Pagi)',
        status: 'NOT_CREATED',
        inchargeName: '—',
        submittedAt: null,
      },
      {
        shiftCode: 'SHIFT_2',
        shiftName: 'Shift 2 (Sore - Malam)',
        status: 'NOT_CREATED',
        inchargeName: '—',
        submittedAt: null,
      },
    ]
  }
}

async function fetchMonthRevenue(
  startDate: string,
  endDateExclusive: string,
): Promise<{ data: number[] | null; error: string | null }> {
  const { data: reports, error: reportError } = await supabase
    .from('shift_reports')
    .select('id')
    .gte('report_date', startDate)
    .lt('report_date', endDateExclusive)
    .in('status', ['SUBMITTED', 'LOCKED'])

  if (reportError) {
    return { data: null, error: `Gagal memuat omzet: ${reportError.message}` }
  }

  const reportIds = (reports ?? []).map((report) => report.id)
  if (reportIds.length === 0) {
    return { data: [], error: null }
  }

  const { data: revenues, error: revenueError } = await supabase
    .from('shift_revenues')
    .select('amount')
    .in('shift_report_id', reportIds)

  if (revenueError) {
    return { data: null, error: `Gagal memuat omzet: ${revenueError.message}` }
  }

  return {
    data: (revenues ?? []).map((row) => Number(row.amount) || 0),
    error: null,
  }
}

export async function loadDashboard(now: Date = new Date()): Promise<DashboardLoadResult> {
  const yearMonth = getCurrentYearMonth(now)
  const range = getMonthDateRange(yearMonth)
  const today = getTodayDateString(now)

  const prevYearMonth = getPreviousYearMonth(yearMonth)
  const prevRange = getMonthDateRange(prevYearMonth)
  const [stockRes, itemsRes, linesRes, revenueRes, todayShifts, prevRevenueRes] =
    await Promise.all([
      fetchWarehouseStock(false),
      fetchMonthlyItemsWithMeta(),
      fetchMonthlyShiftLines(range.startDate, range.endDateExclusive),
      fetchMonthRevenue(range.startDate, range.endDateExclusive),
      fetchTodayShifts(today),
      // Pembanding bulan lalu: gagal dimuat tidak boleh merusak beranda.
      fetchMonthRevenue(prevRange.startDate, prevRange.endDateExclusive),
    ])

  const error = stockRes.error || itemsRes.error || linesRes.error || revenueRes.error
  if (error || !stockRes.data || !itemsRes.data || !linesRes.data || !revenueRes.data) {
    return { data: null, error: error || 'Gagal memuat beranda' }
  }

  const stockItems = groupStockBalances(stockRes.data.balances, stockRes.data.itemUnits)
  const usage = aggregateMonthlyUsage(itemsRes.data, linesRes.data)

  return {
    data: buildDashboardModel({
      yearMonth,
      revenueAmounts: revenueRes.data,
      stockItems,
      usage,
      todayShifts,
      prevRevenueAmounts: prevRevenueRes.error ? undefined : (prevRevenueRes.data ?? []),
      hasConsumption: (linesRes.data?.length ?? 0) > 0,
    }),
    error: null,
  }
}
