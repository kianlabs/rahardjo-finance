import { supabase } from '../supabase'
import type { ItemBaseInfo, ShiftReportLineInfo } from '../monthly/types'
import { validateMonthlyLimitInput } from '../monthly/schema'

interface ItemRow {
  id: string
  code: string
  name: string
  category_id: string | null
  base_unit_id: string
  min_stock_alert: number
  monthly_usage_limit: number | null
  monthly_warning_threshold: number | null
  is_active: boolean
}

interface UnitRow {
  id: string
  symbol: string
}

interface CategoryRow {
  id: string
  name: string
}

interface ShiftReportRow {
  id: string
  report_date: string
  shift_id: string
  status: 'DRAFT' | 'SUBMITTED' | 'LOCKED'
}

interface ShiftReportLineRow {
  shift_report_id: string
  item_id: string
  sold_qty: number
  calibration_qty: number
  waste_qty: number
}

export async function fetchMonthlyItemsWithMeta(): Promise<{
  data: ItemBaseInfo[] | null
  error: string | null
}> {
  const { data: items, error: itemsErr } = await supabase
    .from('items')
    .select('id, code, name, category_id, base_unit_id, min_stock_alert, monthly_usage_limit, monthly_warning_threshold, is_active')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (itemsErr) {
    return { data: null, error: `Gagal memuat daftar item: ${itemsErr.message}` }
  }

  const { data: units, error: unitsErr } = await supabase
    .from('units')
    .select('id, symbol')

  if (unitsErr) {
    return { data: null, error: `Gagal memuat daftar satuan: ${unitsErr.message}` }
  }

  const { data: categories, error: catErr } = await supabase
    .from('categories')
    .select('id, name')

  if (catErr) {
    return { data: null, error: `Gagal memuat daftar kategori: ${catErr.message}` }
  }

  const unitMap = new Map((units as UnitRow[] | null || []).map((u) => [u.id, u.symbol]))
  const catMap = new Map((categories as CategoryRow[] | null || []).map((c) => [c.id, c.name]))

  const mapped: ItemBaseInfo[] = ((items as ItemRow[] | null) || []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    categoryId: item.category_id,
    categoryName: (item.category_id && catMap.get(item.category_id)) || 'Tanpa Kategori',
    baseUnitId: item.base_unit_id,
    unitSymbol: unitMap.get(item.base_unit_id) || '-',
    monthlyUsageLimit: item.monthly_usage_limit,
    monthlyWarningThreshold: item.monthly_warning_threshold,
    isActive: item.is_active,
  }))

  return { data: mapped, error: null }
}

// The API returns at most max_rows (1000) rows per request and silently cuts
// the rest. A month can have ~2000 lines, so read every page.
const LINE_PAGE_SIZE = 1000

export interface PageResult<T> {
  data: T[] | null
  error: string | null
}

// Reads pages until one comes back shorter than pageSize. `from`/`to` are
// inclusive row offsets, matching Supabase .range(from, to).
export async function collectPages<T>(
  fetchPage: (from: number, to: number) => Promise<PageResult<T>>,
  pageSize: number = LINE_PAGE_SIZE
): Promise<PageResult<T>> {
  const all: T[] = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1)
    if (error) {
      return { data: null, error }
    }
    const page = data || []
    all.push(...page)
    if (page.length < pageSize) {
      return { data: all, error: null }
    }
  }
}

function fetchAllLines(reportIds: string[]): Promise<PageResult<ShiftReportLineRow>> {
  return collectPages<ShiftReportLineRow>(async (from, to) => {
    const { data, error } = await supabase
      .from('shift_report_lines')
      .select('shift_report_id, item_id, sold_qty, calibration_qty, waste_qty')
      .in('shift_report_id', reportIds)
      .order('id', { ascending: true })
      .range(from, to)
    return {
      data: (data as ShiftReportLineRow[] | null) ?? null,
      error: error ? error.message : null,
    }
  })
}

export async function fetchMonthlyShiftLines(
  startDate: string,
  endDateExclusive: string,
  options?: { inchargeId?: string }
): Promise<{ data: ShiftReportLineInfo[] | null; error: string | null }> {
  let query = supabase
    .from('shift_reports')
    .select('id, report_date, shift_id, status')
    .gte('report_date', startDate)
    .lt('report_date', endDateExclusive)
    .in('status', ['SUBMITTED', 'LOCKED'])

  if (options?.inchargeId) {
    query = query.eq('incharge_id', options.inchargeId)
  }

  const { data: reports, error: repErr } = await query

  if (repErr) {
    return { data: null, error: `Gagal memuat laporan shift: ${repErr.message}` }
  }

  const typedReports = (reports as ShiftReportRow[] | null) || []
  if (typedReports.length === 0) {
    return { data: [], error: null }
  }

  const reportIds = typedReports.map((r) => r.id)
  const reportDateMap = new Map(typedReports.map((r) => [r.id, r.report_date]))
  const { data: lines, error: lineErr } = await fetchAllLines(reportIds)

  if (lineErr) {
    return { data: null, error: `Gagal memuat rincian laporan shift: ${lineErr}` }
  }

  const mappedLines: ShiftReportLineInfo[] = (
    (lines as ShiftReportLineRow[] | null) || []
  ).map((l) => ({
    shiftReportId: l.shift_report_id,
    reportDate: reportDateMap.get(l.shift_report_id),
    itemId: l.item_id,
    soldQty: Number(l.sold_qty) || 0,
    calibrationQty: Number(l.calibration_qty) || 0,
    wasteQty: Number(l.waste_qty) || 0,
  }))

  return { data: mappedLines, error: null }
}

export async function updateItemMonthlyLimits(
  itemId: string,
  input: { monthlyUsageLimit: unknown; monthlyWarningThreshold: unknown }
): Promise<{ success: boolean; error: string | null }> {
  const validation = validateMonthlyLimitInput(input)
  if (!validation.success || !validation.data) {
    const errorMsg = validation.errors
      ? Object.values(validation.errors).join(', ')
      : 'Data input batas tidak valid'
    return { success: false, error: errorMsg }
  }

  const { monthlyUsageLimit, monthlyWarningThreshold } = validation.data
  const { error } = await supabase
    .from('items')
    .update({
      monthly_usage_limit: monthlyUsageLimit,
      monthly_warning_threshold: monthlyWarningThreshold,
    })
    .eq('id', itemId)
    .select('id')

  if (error) {
    return { success: false, error: `Gagal menyimpan batas: ${error.message}` }
  }

  return { success: true, error: null }
}
