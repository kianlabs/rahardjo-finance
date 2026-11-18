import { cellToText, nameKey } from './importCells'
import { CATEGORY_COLUMNS, VENDOR_COLUMNS } from './importColumns'
import { planItems } from './importItems'
import { duplicateChecker, toRowResult, toSheetResult, zodMessages } from './importRows'
import type {
  CategoryImportData,
  ImportCatalog,
  ImportPlan,
  ImportWorkbook,
  RawTable,
  VendorImportData,
} from './importTypes'
import { categoryInputSchema, vendorInputSchema } from './schema'

export * from './importTypes'
export { COLUMNS_BY_DATASET } from './importColumns'
export { cellToText, parseNumberCell } from './importCells'
export { matchSheetName } from './importTable'

function planCategories(table: RawTable | undefined, catalog: ImportCatalog) {
  return toSheetResult<CategoryImportData>('kategori', table, CATEGORY_COLUMNS, (rows) => {
    const checkName = duplicateChecker(new Set(catalog.categories.map((c) => nameKey(c.name))), 'Kategori')
    return rows.map((row) => {
      const name = cellToText(row.cells.nama)
      const parsed = categoryInputSchema.safeParse({ name: name ?? '' })
      const messages = parsed.success ? [] : zodMessages(parsed.error)
      const duplicate = checkName(name, row.rowNumber)
      if (duplicate) messages.push(duplicate)
      return toRowResult(row, messages, { name: parsed.success ? parsed.data.name : '' })
    })
  })
}

function planVendors(table: RawTable | undefined, catalog: ImportCatalog) {
  return toSheetResult<VendorImportData>('vendor', table, VENDOR_COLUMNS, (rows) => {
    const checkName = duplicateChecker(new Set(catalog.vendors.map((v) => nameKey(v.name))), 'Vendor')
    return rows.map((row) => {
      const input = {
        name: cellToText(row.cells.nama) ?? '',
        contactPerson: cellToText(row.cells.kontak),
        phone: cellToText(row.cells.telepon),
        address: cellToText(row.cells.alamat),
      }
      const parsed = vendorInputSchema.safeParse(input)
      const messages = parsed.success ? [] : zodMessages(parsed.error)
      const duplicate = checkName(input.name || undefined, row.rowNumber)
      if (duplicate) messages.push(duplicate)
      const data: VendorImportData = {
        name: input.name,
        contactPerson: input.contactPerson ?? null,
        phone: input.phone ?? null,
        address: input.address ?? null,
      }
      return toRowResult(row, messages, data)
    })
  })
}

/**
 * Validates a parsed workbook against the current catalog. Import only creates:
 * duplicates (in the file or already in the catalog) are errors, never updates.
 */
export function buildImportPlan(workbook: ImportWorkbook, catalog: ImportCatalog): ImportPlan {
  const categories = planCategories(workbook.kategori, catalog)
  const vendors = planVendors(workbook.vendor, catalog)
  const names = new Map<string, string>()
  for (const row of categories.rows) {
    if (row.fields.nama) names.set(nameKey(row.fields.nama), row.fields.nama)
  }
  const items = planItems(workbook.item, catalog, { names, usable: categories.canImport })
  return { categories, vendors, items }
}
