import { supabase } from '../supabase'
import { blankToNull } from './helpers'
import { nameKey } from './importCells'
import { importDbMessage, type ImportSaveOutcome } from './importOutcome'
import type { ImportDataset, ImportPlan, SheetImportResult } from './importTypes'

export type { ImportSaveOutcome }

type StepResult = { ok: true; count: number } | { ok: false; message: string }

function okData<T>(sheet: SheetImportResult<T>): T[] {
  return sheet.rows.flatMap((row) => (row.data ? [row.data] : []))
}

async function insertCategories(plan: ImportPlan, ids: Map<string, string>): Promise<StepResult> {
  const rows = okData(plan.categories).map((row) => ({ name: row.name, description: null }))
  // One insert call per sheet: the database applies it all-or-nothing.
  const { data, error } = await supabase.from('categories').insert(rows).select('id, name')
  if (error) return { ok: false, message: importDbMessage(error, 'Gagal menyimpan kategori.') }
  for (const row of (data ?? []) as { id: string; name: string }[]) ids.set(nameKey(row.name), row.id)
  return { ok: true, count: rows.length }
}

async function insertVendors(plan: ImportPlan): Promise<StepResult> {
  const rows = okData(plan.vendors).map((row) => ({
    name: row.name,
    contact_person: blankToNull(row.contactPerson ?? undefined),
    phone: blankToNull(row.phone ?? undefined),
    address: blankToNull(row.address ?? undefined),
  }))
  const { error } = await supabase.from('vendors').insert(rows)
  if (error) return { ok: false, message: importDbMessage(error, 'Gagal menyimpan vendor.') }
  return { ok: true, count: rows.length }
}

async function insertItems(plan: ImportPlan, newCategoryIds: Map<string, string>): Promise<StepResult> {
  const rows = []
  for (const item of okData(plan.items)) {
    const categoryId = item.categoryId ?? newCategoryIds.get(nameKey(item.categoryName))
    if (!categoryId) return { ok: false, message: `Kategori "${item.categoryName}" belum tersimpan.` }
    rows.push({
      code: item.code,
      name: item.name,
      category_id: categoryId,
      base_unit_id: item.baseUnitId,
      min_stock_alert: item.minStockAlert,
      default_unit_cost: item.defaultUnitCost,
      monthly_usage_limit: item.monthlyUsageLimit,
    })
  }
  const { error } = await supabase.from('items').insert(rows)
  if (error) return { ok: false, message: importDbMessage(error, 'Gagal menyimpan item.') }
  return { ok: true, count: rows.length }
}

/** Saves every importable sheet in the order Kategori, Vendor, Item and stops at the first failure. */
export async function saveImportPlan(plan: ImportPlan): Promise<ImportSaveOutcome> {
  const categoryIds = new Map<string, string>()
  const steps: { dataset: ImportDataset; enabled: boolean; run: () => Promise<StepResult> }[] = [
    { dataset: 'kategori', enabled: plan.categories.canImport, run: () => insertCategories(plan, categoryIds) },
    { dataset: 'vendor', enabled: plan.vendors.canImport, run: () => insertVendors(plan) },
    { dataset: 'item', enabled: plan.items.canImport, run: () => insertItems(plan, categoryIds) },
  ]
  const saved: ImportSaveOutcome['saved'] = []
  for (const step of steps) {
    if (!step.enabled) continue
    const result = await step.run()
    if (!result.ok) return { saved, failure: { dataset: step.dataset, message: result.message } }
    saved.push({ dataset: step.dataset, count: result.count })
  }
  return { saved, failure: null }
}

/** Number of rows that "Impor" would write: only sheets without errors count. */
export function importableRowCount(plan: ImportPlan): number {
  return [plan.categories, plan.vendors, plan.items].reduce(
    (sum, sheet) => sum + (sheet.canImport ? sheet.okCount : 0),
    0,
  )
}
