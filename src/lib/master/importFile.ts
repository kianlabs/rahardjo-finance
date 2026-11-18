import { parseCsv } from './importCsv'
import { checkXlsxZip } from './importZip'
import { matchSheetName } from './importTable'
import { IMPORT_LIMITS, type ImportWorkbook, type RawTable } from './importTypes'

export type ParsedImportFile =
  | { kind: 'xlsx'; workbook: ImportWorkbook }
  | { kind: 'csv'; table: RawTable }

/** Error with a message that is safe to show to the user. */
export class ImportFileError extends Error {}

const XLSX_ZIP_SIGNATURE = [0x50, 0x4b] // "PK"

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot).toLowerCase()
}

/** Checks extension and size. Returns an Indonesian error message or null when acceptable. */
export function validateImportFile(file: { name: string; size: number }): string | null {
  const extension = extensionOf(file.name)
  if (extension === '.xls') return 'Format .xls lama tidak didukung. Simpan ulang sebagai .xlsx atau .csv.'
  if (extension !== '.xlsx' && extension !== '.csv') return 'Format file harus .xlsx atau .csv.'
  if (file.size === 0) return 'File kosong.'
  if (file.size > IMPORT_LIMITS.maxFileBytes) {
    return `Ukuran file maksimal ${IMPORT_LIMITS.maxFileBytes / (1024 * 1024)} MB.`
  }
  return null
}

/** Keeps only sheets named Kategori, Vendor or Item (case and spacing ignored); the first match wins. */
export function pickWorkbook(sheets: { sheet: string; data: unknown[][] }[]): ImportWorkbook {
  const workbook: ImportWorkbook = {}
  for (const { sheet, data } of sheets) {
    const dataset = matchSheetName(sheet)
    if (dataset && !workbook[dataset]) workbook[dataset] = data
  }
  return workbook
}

async function readXlsx(file: File): Promise<ImportWorkbook> {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  if (!XLSX_ZIP_SIGNATURE.every((byte, index) => head[index] === byte)) {
    throw new ImportFileError('File bukan .xlsx yang valid.')
  }
  const zipProblem = await checkXlsxZip(file)
  if (zipProblem) throw new ImportFileError(zipProblem)
  const { default: readXlsxFile } = await import('read-excel-file/browser')
  let sheets: Awaited<ReturnType<typeof readXlsxFile>>
  try {
    sheets = await readXlsxFile(file)
  } catch {
    throw new ImportFileError('File .xlsx tidak bisa dibaca. Pastikan file tidak rusak.')
  }
  const workbook = pickWorkbook(sheets)
  if (Object.keys(workbook).length === 0) {
    throw new ImportFileError('Tidak ada sheet bernama Kategori, Vendor, atau Item di file ini.')
  }
  return workbook
}

/** Validates and reads a user-selected file. Reads cell values only; formulas are never evaluated. */
export async function readImportFile(file: File): Promise<ParsedImportFile> {
  const problem = validateImportFile(file)
  if (problem) throw new ImportFileError(problem)
  if (extensionOf(file.name) === '.csv') {
    const table = parseCsv(await file.text())
    if (table.length === 0) throw new ImportFileError('File CSV kosong.')
    return { kind: 'csv', table }
  }
  return { kind: 'xlsx', workbook: await readXlsx(file) }
}
