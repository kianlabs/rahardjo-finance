export interface CategoryRow {
  id: string
  name: string
  description: string | null
}

export interface UnitRow {
  id: string
  name: string
  symbol: string
}

export interface VendorRow {
  id: string
  name: string
  contactPerson: string | null
  phone: string | null
  address: string | null
  isActive: boolean
}

export interface ItemRow {
  id: string
  code: string
  name: string
  categoryId: string
  categoryName: string
  baseUnitId: string
  baseUnitSymbol: string
  minStockAlert: number
  defaultUnitCost: number
  monthlyUsageLimit: number | null
  isActive: boolean
}

export interface ConversionRow {
  id: string
  itemId: string
  itemName: string
  fromUnitId: string
  fromUnitSymbol: string
  toUnitSymbol: string
  multiplier: number
}

export interface MasterCatalog {
  categories: CategoryRow[]
  units: UnitRow[]
  vendors: VendorRow[]
  items: ItemRow[]
  conversions: ConversionRow[]
}

export interface MasterResult<T> {
  data: T | null
  error: string | null
}

export interface MasterMutation {
  success: boolean
  error: string | null
}

export interface DbError {
  message?: string
  code?: string
}

export function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed : null
}

export function formatDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Data yang sama sudah ada. Gunakan nama atau kode yang lain.'
  }
  if (error?.code === '23503') {
    return 'Pilihan kategori, satuan, atau item tidak ditemukan.'
  }
  if (/row-level security/i.test(message)) {
    return 'Akses ditolak: perubahan ini tidak diizinkan untuk peran Anda.'
  }
  return message || fallback
}
