import {
  createShiftReportDraft,
  fetchShiftReport,
  fetchShiftReportLines,
  saveShiftReportDraft,
  type ActiveItemWithUnit,
} from '../../data/shiftReports'
import { createExpense } from '../../finance/api'
import { createDailyFinancialRecap } from '../../finance/financialRecap'
import type { DailyFinancialRecapInput } from '../../finance/financialRecapModel'
import { createMonthlyPurchase } from '../../finance/monthlyPurchase'
import type { MonthlyPurchaseInput } from '../../finance/monthlyPurchaseModel'
import { createMonthlyRevenue } from '../../finance/revenue'
import type { MonthlyRevenueInput } from '../../finance/revenueModel'
import { calcClosing, type ShiftLineInput } from '../../shift/calc'
import { createWarehouseStock } from '../../warehouse/warehouseStock'
import type { WarehouseStockInput } from '../../warehouse/warehouseStockModel'
import type { ImportPreviewRow } from '../parseUtils'
import type { DailyShiftImportRecord } from './dailyShift'
import type { PnlExpenseImportRecord } from './pnlExpense'
import { runRowCommits, type ImportExecutionSummary } from './shared'

export function commitRevenueImport(
  validRows: ImportPreviewRow<MonthlyRevenueInput>[],
): Promise<ImportExecutionSummary> {
  return runRowCommits(validRows, createMonthlyRevenue)
}

export function commitMonthlyPurchaseImport(
  validRows: ImportPreviewRow<MonthlyPurchaseInput>[],
): Promise<ImportExecutionSummary> {
  return runRowCommits(validRows, createMonthlyPurchase)
}

export function commitWarehouseStockImport(
  validRows: ImportPreviewRow<WarehouseStockInput>[],
): Promise<ImportExecutionSummary> {
  return runRowCommits(validRows, createWarehouseStock)
}

export async function commitDailyShiftImport(
  validRows: ImportPreviewRow<DailyShiftImportRecord>[],
  userId: string,
  activeItems: ActiveItemWithUnit[],
): Promise<ImportExecutionSummary> {
  const groups = new Map<string, ImportPreviewRow<DailyShiftImportRecord>[]>()
  for (const row of validRows) {
    if (!row.data) continue
    const key = `${row.data.reportDate}|${row.data.shiftId}`
    const list = groups.get(key) ?? []
    list.push(row)
    groups.set(key, list)
  }

  let savedCount = 0
  const failures: { rowNumber: number; reason: string }[] = []

  for (const groupRows of groups.values()) {
    const first = groupRows[0]?.data
    if (!first) continue

    const existing = await fetchShiftReport(first.reportDate, first.shiftId)
    if (existing.error) {
      groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason: existing.error! }))
      continue
    }

    let report = existing.data
    if (report && report.status !== 'DRAFT') {
      const reason = `Laporan ${first.reportDate} (${first.shiftCode}) sudah berstatus ${report.status} dan tidak bisa ditimpa.`
      groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason }))
      continue
    }

    if (!report) {
      const created = await createShiftReportDraft({
        reportDate: first.reportDate,
        shiftId: first.shiftId,
        userId,
        activeItems,
      })
      if (created.error || !created.data) {
        const reason = created.error || 'Gagal membuat draf laporan shift.'
        groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason }))
        continue
      }
      report = created.data
    }

    const existingLinesRes = await fetchShiftReportLines(report.id)
    const existingByItem = new Map(
      (existingLinesRes.data ?? []).map((line) => [line.item_id, line]),
    )

    const linesToSave: ShiftLineInput[] = groupRows
      .filter(
        (r): r is ImportPreviewRow<DailyShiftImportRecord> & { data: DailyShiftImportRecord } =>
          Boolean(r.data),
      )
      .map((r) => {
        const d = r.data
        const prev = existingByItem.get(d.itemId)
        const opening = d.openingQty > 0 ? d.openingQty : Number(prev?.opening_qty ?? 0)
        const partial = {
          opening_qty: opening,
          incoming_1_qty: d.incomingQty,
          incoming_2_qty: 0,
          sold_qty: d.soldQty,
          calibration_qty: d.calibrationQty,
          waste_qty: d.wasteQty,
        }
        const base: ShiftLineInput = {
          item_id: d.itemId,
          item_code: d.itemCode,
          item_name: d.itemName,
          unit_symbol: '',
          ...partial,
          waste_reason: d.wasteReason || null,
          closing_qty: calcClosing(partial),
        }
        return base
      })

    const saveRes = await saveShiftReportDraft({
      reportId: report.id,
      notes: report.notes,
      lines: linesToSave,
    })

    if (saveRes.error) {
      groupRows.forEach((r) => failures.push({ rowNumber: r.rowNumber, reason: saveRes.error! }))
    } else {
      savedCount += groupRows.length
    }
  }

  return { savedCount, failedCount: failures.length, failures }
}

export function commitPnlExpenseImport(
  validRows: ImportPreviewRow<PnlExpenseImportRecord>[],
): Promise<ImportExecutionSummary> {
  return runRowCommits(validRows, (data) =>
    createExpense({
      categoryId: data.categoryId,
      expenseDate: data.expenseDate,
      amount: data.amount,
      paymentReference: data.paymentReference,
      notes: data.notes,
    }),
  )
}

export function commitFinancialRecapImport(
  validRows: ImportPreviewRow<DailyFinancialRecapInput>[],
): Promise<ImportExecutionSummary> {
  return runRowCommits(validRows, createDailyFinancialRecap)
}
