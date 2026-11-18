export type ImportDataset = 'kategori' | 'vendor' | 'item'

export const IMPORT_DATASETS: readonly ImportDataset[] = ['kategori', 'vendor', 'item']

/** Names of the sheets in the template, also used as labels. */
export const DATASET_LABEL: Record<ImportDataset, string> = {
  kategori: 'Kategori',
  vendor: 'Vendor',
  item: 'Item',
}

export const IMPORT_LIMITS = {
  maxFileBytes: 2 * 1024 * 1024,
  maxRows: 500,
} as const

/** Rows of cells as read from a file; row 0 is the header. */
export type RawTable = unknown[][]

export type ImportWorkbook = Partial<Record<ImportDataset, RawTable>>

export interface ImportRowResult<T> {
  /** Row number as shown in the spreadsheet (header is row 1). */
  rowNumber: number
  status: 'ok' | 'error'
  messages: string[]
  /** Parsed values for the database; null when the row has errors. */
  data: T | null
  /** Cleaned cell text per column key, for the preview table. */
  fields: Record<string, string>
}

export interface SheetImportResult<T> {
  dataset: ImportDataset
  /** False when the file has no sheet for this dataset. */
  present: boolean
  /** Problems with the sheet as a whole (missing column, too many rows). */
  sheetErrors: string[]
  rows: ImportRowResult<T>[]
  okCount: number
  errorCount: number
  /** True only when the sheet has rows and none has an error. */
  canImport: boolean
}

export interface CategoryImportData {
  name: string
}

export interface VendorImportData {
  name: string
  contactPerson: string | null
  phone: string | null
  address: string | null
}

export interface ItemImportData {
  code: string
  name: string
  categoryName: string
  /** Null when the category is created by the same file's Kategori sheet. */
  categoryId: string | null
  baseUnitId: string
  unitSymbol: string
  minStockAlert: number
  defaultUnitCost: number
  monthlyUsageLimit: number | null
}

export interface ImportPlan {
  categories: SheetImportResult<CategoryImportData>
  vendors: SheetImportResult<VendorImportData>
  items: SheetImportResult<ItemImportData>
}

/** The part of the master catalog that import validation needs. */
export interface ImportCatalog {
  categories: { id: string; name: string }[]
  units: { id: string; name: string; symbol: string }[]
  vendors: { name: string }[]
  items: { code: string }[]
}
