import { cellToText, nameKey, parseNumberCell } from './importCells'
import { ITEM_COLUMNS } from './importColumns'
import { duplicateChecker, toRowResult, toSheetResult, zodMessages } from './importRows'
import type { TableRow } from './importTable'
import type { ImportCatalog, ItemImportData, RawTable, SheetImportResult } from './importTypes'
import { itemInputSchema } from './schema'

/** Categories named in the same file's Kategori sheet. `usable` is false when that sheet has errors. */
export interface FileCategories {
  names: Map<string, string>
  usable: boolean
}

interface CategoryRef {
  id: string | null
  name: string
}

interface UnitRef {
  id: string
  symbol: string
}

function resolveCategory(
  cell: string | undefined,
  catalog: ImportCatalog,
  file: FileCategories,
): { ref: CategoryRef | null; message: string | null } {
  if (cell === undefined) return { ref: null, message: 'Kategori wajib diisi.' }
  const key = nameKey(cell)
  const existing = catalog.categories.find((category) => nameKey(category.name) === key)
  if (existing) return { ref: { id: existing.id, name: existing.name }, message: null }
  const fromFile = file.names.get(key)
  if (fromFile && file.usable) return { ref: { id: null, name: fromFile }, message: null }
  if (fromFile) {
    return { ref: null, message: `Kategori "${cell}" ada di sheet Kategori, tetapi sheet itu masih punya kesalahan.` }
  }
  return {
    ref: null,
    message: `Kategori "${cell}" tidak ditemukan. Buat dulu di master data atau tambahkan di sheet Kategori.`,
  }
}

function resolveUnit(
  cell: string | undefined,
  catalog: ImportCatalog,
): { ref: UnitRef | null; message: string | null } {
  if (cell === undefined) return { ref: null, message: 'Satuan wajib diisi.' }
  const key = nameKey(cell)
  const unit =
    catalog.units.find((u) => nameKey(u.symbol) === key) ?? catalog.units.find((u) => nameKey(u.name) === key)
  if (unit) return { ref: { id: unit.id, symbol: unit.symbol }, message: null }
  const available = catalog.units.slice(0, 8).map((u) => u.symbol).join(', ')
  return { ref: null, message: `Satuan "${cell}" tidak ditemukan. Gunakan simbol satuan yang ada (${available}).` }
}

// Unreadable numbers become NaN so the schema reports "harus berupa angka".
function numberCell(value: unknown, fallback: number): number {
  const parsed = parseNumberCell(value)
  return parsed.ok ? (parsed.value ?? fallback) : Number.NaN
}

function nullableNumberCell(value: unknown): number | null {
  const parsed = parseNumberCell(value)
  return parsed.ok ? (parsed.value ?? null) : Number.NaN
}

function planItemRow(
  row: TableRow,
  catalog: ImportCatalog,
  file: FileCategories,
  checkCode: ReturnType<typeof duplicateChecker>,
) {
  const code = cellToText(row.cells.kode)
  const category = resolveCategory(cellToText(row.cells.kategori), catalog, file)
  const unit = resolveUnit(cellToText(row.cells.satuan), catalog)
  const minStockAlert = numberCell(row.cells.stok, 0)
  const defaultUnitCost = numberCell(row.cells.harga, 0)
  const monthlyUsageLimit = nullableNumberCell(row.cells.batas)

  const parsed = itemInputSchema.safeParse({
    code: code ?? '',
    name: cellToText(row.cells.nama) ?? '',
    categoryId: category.ref ? 'ok' : 'x',
    baseUnitId: unit.ref ? 'ok' : 'x',
    minStockAlert,
    defaultUnitCost,
    monthlyUsageLimit,
  })
  const messages = [
    ...(parsed.success ? [] : zodMessages(parsed.error, ['categoryId', 'baseUnitId'])),
    ...[category.message, unit.message, checkCode(code, row.rowNumber)].filter((m): m is string => m !== null),
  ]
  const data: ItemImportData | null =
    parsed.success && category.ref && unit.ref
      ? {
          code: parsed.data.code.toUpperCase(),
          name: parsed.data.name,
          categoryName: category.ref.name,
          categoryId: category.ref.id,
          baseUnitId: unit.ref.id,
          unitSymbol: unit.ref.symbol,
          minStockAlert: parsed.data.minStockAlert,
          defaultUnitCost: parsed.data.defaultUnitCost,
          monthlyUsageLimit: parsed.data.monthlyUsageLimit,
        }
      : null
  return toRowResult(row, messages, data)
}

export function planItems(
  table: RawTable | undefined,
  catalog: ImportCatalog,
  file: FileCategories,
): SheetImportResult<ItemImportData> {
  return toSheetResult<ItemImportData>('item', table, ITEM_COLUMNS, (rows) => {
    const checkCode = duplicateChecker(new Set(catalog.items.map((item) => nameKey(item.code))), 'Kode')
    return rows.map((row) => planItemRow(row, catalog, file, checkCode))
  })
}
