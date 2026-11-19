/** Every record the suite creates carries this text so the lead can find and clean it. */
export const MARKER = 'E2EPROD'

/** Username prefix of every account the suite creates. */
export const USERNAME_PREFIX = 'e2eprod'

export const BARISTA_USERNAME = `${USERNAME_PREFIX}barista`
export const PIN_USERNAME = `${USERNAME_PREFIX}pin`

/** Where the marker is written, for the cleanup. Each name below also ends with the per-run suffix. */
export const MARKED_FIELDS = [
  'categories.name / description',
  'units.name (symbol starts with "e2")',
  'vendors.name / contact / address',
  'items.name (code starts with "EP")',
  'goods_receipts notes, stocktake reason',
  'purchases notes, expense_categories.name',
  'expenses payment reference / notes',
  'shift report notes and correction reason',
  'profiles.full_name (username starts with "e2eprod")',
] as const

export interface RunNames {
  suffix: string
  category: string
  categoryRenamed: string
  unit: string
  unitSymbol: string
  vendor: string
  vendorRenamed: string
  itemCoffee: string
  itemMilk: string
  codeCoffee: string
  codeMilk: string
  expenseCategory: string
  receiptNote: string
  fullNameBarista: string
  fullNamePin: string
}

/** Builds every marked name from the run id (a base36 timestamp), so reruns never collide. */
export function namesFor(runId: string): RunNames {
  const suffix = `${MARKER}-${runId}`
  const code = runId.toUpperCase()
  return {
    suffix,
    category: `${suffix} Kategori`,
    categoryRenamed: `${suffix} Kategori Ubah`,
    unit: `${suffix} Kilogram`,
    unitSymbol: `e2${runId}`.slice(0, 12),
    vendor: `${suffix} Vendor`,
    vendorRenamed: `${suffix} Vendor Ubah`,
    itemCoffee: `${MARKER} Biji Kopi ${runId}`,
    itemMilk: `${MARKER} Susu Segar ${runId}`,
    codeCoffee: `EPK${code}`,
    codeMilk: `EPM${code}`,
    expenseCategory: `${suffix} Listrik`,
    receiptNote: `${suffix} penerimaan`,
    fullNameBarista: `${MARKER} Barista`,
    fullNamePin: `${MARKER} PIN`,
  }
}
