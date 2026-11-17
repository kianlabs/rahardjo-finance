import { supabase } from '../supabase'
import { fetchMonthlyItemsWithMeta, fetchMonthlyShiftLines } from '../data/monthlyRecap'
import { fetchWarehouseStock } from '../data/stock'
import { aggregateMonthlyUsage } from '../monthly/aggregate'
import { getCurrentYearMonth, getMonthDateRange } from '../monthly/dateUtils'
import { groupStockBalances } from '../warehouse/mapStock'
import { buildDashboardModel, type DashboardModel } from './summary'

export interface DashboardLoadResult {
  data: DashboardModel | null
  error: string | null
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

  const [stockRes, itemsRes, linesRes, revenueRes] = await Promise.all([
    fetchWarehouseStock(false),
    fetchMonthlyItemsWithMeta(),
    fetchMonthlyShiftLines(range.startDate, range.endDateExclusive),
    fetchMonthRevenue(range.startDate, range.endDateExclusive),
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
    }),
    error: null,
  }
}
