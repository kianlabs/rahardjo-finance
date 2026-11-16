import { z } from 'zod';
import { supabase } from '../supabase';
import {
  aggregateDailyReport,
  type DailyReportAggregate,
  type ItemMeta,
  type ShiftCode,
  type ShiftLineInput,
  type ShiftSummary,
} from '../daily/aggregate';
import { aggregateRevenue, type DailyRevenueSummary } from '../daily/revenue';
interface ShiftRow { id: string; code: string; name: string; }
interface ShiftReportRow {
  id: string;
  report_date: string;
  shift_id: string;
  incharge_id: string | null;
  status: 'DRAFT' | 'SUBMITTED' | 'LOCKED';
  submitted_at: string | null;
  notes: string | null;
}
interface LineRow {
  shift_report_id: string;
  item_id: string;
  opening_qty: number;
  incoming_1_qty: number;
  incoming_2_qty: number;
  sold_qty: number;
  calibration_qty: number;
  waste_qty: number;
  waste_reason: string | null;
  closing_qty: number;
}
interface RevenueRow { shift_report_id: string; amount: number | string | null; }
interface ItemRow { id: string; code: string; name: string; base_unit_id: string; }
interface UnitRow { id: string; symbol: string; }
interface ProfileRow { id: string; full_name: string | null; }
export interface DailyReportOptions {
  includeRevenue: boolean;
}
export type DailyReportResult =
  | { success: true; data: DailyReportAggregate; revenue: DailyRevenueSummary | null }
  | { success: false; error: string };
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal tidak valid (YYYY-MM-DD)');
async function fetchMasterData(): Promise<{ shifts: ShiftRow[]; items: ItemMeta[] } | null> {
  const [shiftRes, itemRes, unitRes] = await Promise.all([
    supabase.from('shifts').select('id, code, name').order('code'),
    supabase.from('items').select('id, code, name, base_unit_id').order('code'),
    supabase.from('units').select('id, symbol'),
  ]);
  if (shiftRes.error || itemRes.error || unitRes.error) return null;
  const unitMap = new Map<string, string>(((unitRes.data as UnitRow[]) || []).map((u) => [u.id, u.symbol]));
  const items: ItemMeta[] = ((itemRes.data as ItemRow[]) || []).map((item) => ({
    id: item.id,
    code: item.code,
    name: item.name,
    unitSymbol: unitMap.get(item.base_unit_id) ?? '',
  }));
  return { shifts: (shiftRes.data as ShiftRow[]) || [], items };
}
async function fetchProfiles(inchargeIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (inchargeIds.length === 0) return map;
  const res = await supabase.from('profiles').select('id, full_name').in('id', inchargeIds);
  if (!res.error && res.data) {
    for (const p of res.data as ProfileRow[]) {
      if (p.full_name) map.set(p.id, p.full_name);
    }
  }
  return map;
}
function buildShiftSummaries(
  shifts: ShiftRow[],
  reports: ShiftReportRow[],
  profileMap: Map<string, string>,
): Record<ShiftCode, ShiftSummary> {
  const summaries: Record<ShiftCode, ShiftSummary> = {
    SHIFT_1: { shiftCode: 'SHIFT_1', shiftName: 'Shift 1 (Pagi)', status: 'NOT_CREATED', inchargeName: '—', notes: null, submittedAt: null },
    SHIFT_2: { shiftCode: 'SHIFT_2', shiftName: 'Shift 2 (Sore - Malam)', status: 'NOT_CREATED', inchargeName: '—', notes: null, submittedAt: null },
  };
  for (const s of shifts) {
    const code = s.code as ShiftCode;
    if (code !== 'SHIFT_1' && code !== 'SHIFT_2') continue;
    const report = reports.find((r) => r.shift_id === s.id);
    if (!report) {
      summaries[code].shiftName = s.name || summaries[code].shiftName;
      continue;
    }
    summaries[code] = {
      shiftCode: code,
      shiftName: s.name || summaries[code].shiftName,
      status: report.status,
      inchargeName: report.incharge_id ? profileMap.get(report.incharge_id) ?? '—' : '—',
      notes: report.notes,
      submittedAt: report.submitted_at,
    };
  }
  return summaries;
}
function buildReportShiftMap(reports: ShiftReportRow[], shifts: ShiftRow[]): Map<string, ShiftCode> {
  const shiftCodeMap = new Map<string, ShiftCode>(shifts.map((s) => [s.id, s.code as ShiftCode]));
  const reportMap = new Map<string, ShiftCode>();
  for (const r of reports) {
    const code = shiftCodeMap.get(r.shift_id);
    if (code) reportMap.set(r.id, code);
  }
  return reportMap;
}
function mapLines(
  rawLines: LineRow[],
  reportMap: Map<string, ShiftCode>,
  itemMap: Map<string, ItemMeta>,
): ShiftLineInput[] {
  const result: ShiftLineInput[] = [];
  for (const line of rawLines) {
    const shiftCode = reportMap.get(line.shift_report_id);
    const item = itemMap.get(line.item_id);
    if (!shiftCode || !item) continue;
    result.push({
      shiftCode,
      itemId: item.id,
      itemCode: item.code,
      itemName: item.name,
      unitSymbol: item.unitSymbol,
      openingQty: Number(line.opening_qty) || 0,
      incoming1Qty: Number(line.incoming_1_qty) || 0,
      incoming2Qty: Number(line.incoming_2_qty) || 0,
      soldQty: Number(line.sold_qty) || 0,
      calibrationQty: Number(line.calibration_qty) || 0,
      wasteQty: Number(line.waste_qty) || 0,
      wasteReason: (line.waste_reason ?? '').trim() || null,
      closingQty: Number(line.closing_qty) || 0,
    });
  }
  return result;
}
async function fetchLineInputs(
  reportIds: string[],
  reportMap: Map<string, ShiftCode>,
  items: ItemMeta[],
): Promise<ShiftLineInput[] | null> {
  if (reportIds.length === 0) return [];
  const linesRes = await supabase
    .from('shift_report_lines')
    .select('shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, waste_reason, closing_qty')
    .in('shift_report_id', reportIds);
  if (linesRes.error) return null;
  const itemMap = new Map<string, ItemMeta>(items.map((i) => [i.id, i]));
  return mapLines((linesRes.data as LineRow[]) || [], reportMap, itemMap);
}
/** Returns amounts keyed by shift code, or null when the query fails. Only called for ADMIN. */
async function fetchRevenueAmounts(
  reportIds: string[],
  reportMap: Map<string, ShiftCode>,
): Promise<Partial<Record<ShiftCode, number>> | null> {
  const amounts: Partial<Record<ShiftCode, number>> = {};
  if (reportIds.length === 0) return amounts;
  const res = await supabase
    .from('shift_revenues')
    .select('shift_report_id, amount')
    .in('shift_report_id', reportIds);
  if (res.error) return null;
  for (const row of (res.data as RevenueRow[]) || []) {
    const code = reportMap.get(row.shift_report_id);
    if (!code || row.amount === null) continue;
    amounts[code] = Number(row.amount);
  }
  return amounts;
}
export async function fetchDailyReportData(
  reportDate: string,
  options: DailyReportOptions,
): Promise<DailyReportResult> {
  const parseResult = dateSchema.safeParse(reportDate);
  if (!parseResult.success) {
    return { success: false, error: 'Format tanggal tidak valid (harus YYYY-MM-DD)' };
  }
  const master = await fetchMasterData();
  if (!master) {
    return { success: false, error: 'Gagal memuat data master bahan dan shift' };
  }
  const reportRes = await supabase
    .from('shift_reports')
    .select('id, report_date, shift_id, incharge_id, status, submitted_at, notes')
    .eq('report_date', reportDate);
  if (reportRes.error) {
    return { success: false, error: 'Gagal memuat laporan shift harian' };
  }
  const reports = (reportRes.data as ShiftReportRow[]) || [];
  const inchargeIds = Array.from(new Set(reports.map((r) => r.incharge_id).filter((id): id is string => Boolean(id))));
  const profileMap = await fetchProfiles(inchargeIds);
  const shiftSummaries = buildShiftSummaries(master.shifts, reports, profileMap);
  const reportIds = reports.map((r) => r.id);
  const reportMap = buildReportShiftMap(reports, master.shifts);
  const lines = await fetchLineInputs(reportIds, reportMap, master.items);
  if (!lines) return { success: false, error: 'Gagal memuat rincian stok shift' };
  let revenue: DailyRevenueSummary | null = null;
  if (options.includeRevenue) {
    const amounts = await fetchRevenueAmounts(reportIds, reportMap);
    if (!amounts) return { success: false, error: 'Gagal memuat omzet harian' };
    revenue = aggregateRevenue(shiftSummaries, amounts);
  }
  const data = aggregateDailyReport({ date: reportDate, shifts: shiftSummaries, items: master.items, lines });
  return { success: true, data, revenue };
}
