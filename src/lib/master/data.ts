import { supabase } from '../supabase'
import {
  blankToNull,
  formatDbError,
  type CategoryRow,
  type MasterCatalog,
  type MasterMutation,
  type MasterResult,
  type UnitRow,
} from './helpers'
import {
  categoryInputSchema,
  conversionInputSchema,
  itemBasicInputSchema,
  itemInputSchema,
  unitInputSchema,
  vendorInputSchema,
  type CategoryInput,
  type ConversionInput,
  type ItemBasicInput,
  type ItemInput,
  type UnitInput,
  type VendorInput,
} from './schema'

export * from './helpers'
export type { ItemBasicInput, ItemInput } from './schema'

/** includeCosts: only ADMIN may read reference prices (get_item_costs); baristas skip the call. */
export async function fetchMasterCatalog(includeCosts = true): Promise<MasterResult<MasterCatalog>> {
  const [categories, units, vendors, items, conversions, costs] = await Promise.all([
    supabase.from('categories').select('id, name, description').order('name'),
    supabase.from('units').select('id, name, symbol').order('name'),
    supabase.from('vendors').select('id, name, contact_person, phone, address, is_active').order('name'),
    supabase
      .from('items')
      .select('id, code, name, category_id, base_unit_id, min_stock_alert, monthly_usage_limit, is_active, categories(name), units(symbol)')
      .order('name'),
    supabase
      .from('item_unit_conversions')
      .select('id, item_id, from_unit_id, multiplier, items(name), units(symbol)')
      .order('created_at', { ascending: false }),
    includeCosts ? supabase.rpc('get_item_costs') : Promise.resolve({ data: [], error: null }),
  ])

  // get_item_costs() khusus ADMIN, jadi barista tidak memanggilnya.
  // Harga acuan memang disembunyikan dari barista, jadi kegagalan ini bukan
  // kegagalan muat katalog: pakai 0 untuk semua harga.
  const failed = [categories.error, units.error, vendors.error, items.error, conversions.error].find(Boolean)
  if (failed) {
    return { data: null, error: formatDbError(failed, 'Gagal memuat master data.') }
  }
  const costRows = costs.error
    ? []
    : ((costs.data ?? []) as Array<{ item_id: string; default_unit_cost: number }>)

  return {
    data: {
      categories: (categories.data ?? []) as CategoryRow[],
      units: (units.data ?? []) as UnitRow[],
      vendors: ((vendors.data ?? []) as Array<{
        id: string
        name: string
        contact_person: string | null
        phone: string | null
        address: string | null
        is_active: boolean
      }>).map((row) => ({
        id: row.id,
        name: row.name,
        contactPerson: row.contact_person,
        phone: row.phone,
        address: row.address,
        isActive: row.is_active,
      })),
      items: ((items.data ?? []) as unknown as Array<{
        id: string
        code: string
        name: string
        category_id: string
        base_unit_id: string
        min_stock_alert: number
        monthly_usage_limit: number | null
        is_active: boolean
        categories: { name: string } | { name: string }[] | null
        units: { symbol: string } | { symbol: string }[] | null
      }>).map((row) => ({
        id: row.id,
        code: row.code,
        name: row.name,
        categoryId: row.category_id,
        categoryName: relationName(row.categories, 'name'),
        baseUnitId: row.base_unit_id,
        baseUnitSymbol: relationName(row.units, 'symbol'),
        minStockAlert: Number(row.min_stock_alert),
        defaultUnitCost: Number(
          costRows.find((cost) => cost.item_id === row.id)?.default_unit_cost ?? 0
        ),
        monthlyUsageLimit: row.monthly_usage_limit == null ? null : Number(row.monthly_usage_limit),
        isActive: row.is_active,
      })),
      conversions: ((conversions.data ?? []) as unknown as Array<{
        id: string
        item_id: string
        from_unit_id: string
        multiplier: number
        items: { name: string } | { name: string }[] | null
        units: { symbol: string } | { symbol: string }[] | null
      }>).map((row) => {
        const item = ((items.data ?? []) as unknown as Array<{ id: string; units: { symbol: string } | { symbol: string }[] | null }>).find(
          (entry) => entry.id === row.item_id
        )
        return {
          id: row.id,
          itemId: row.item_id,
          itemName: relationName(row.items, 'name'),
          fromUnitId: row.from_unit_id,
          fromUnitSymbol: relationName(row.units, 'symbol'),
          toUnitSymbol: item ? relationName(item.units, 'symbol') : '',
          multiplier: Number(row.multiplier),
        }
      }),
    },
    error: null,
  }
}

function relationName<T extends Record<string, string>>(
  value: T | T[] | null,
  key: keyof T
): string {
  if (Array.isArray(value)) return value[0]?.[key] ?? ''
  return value?.[key] ?? ''
}

export async function createCategory(input: CategoryInput): Promise<MasterMutation> {
  const parsed = categoryInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Kategori tidak valid' }
  const { error } = await supabase.from('categories').insert({
    name: parsed.data.name,
    description: blankToNull(parsed.data.description),
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan kategori.') }
  return { success: true, error: null }
}

export async function updateCategory(id: string, input: CategoryInput): Promise<MasterMutation> {
  const parsed = categoryInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Kategori tidak valid' }
  const { error } = await supabase.from('categories').update({
    name: parsed.data.name,
    description: blankToNull(parsed.data.description),
  }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan kategori.') }
  return { success: true, error: null }
}

export async function deleteCategory(id: string): Promise<MasterMutation> {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error?.code === '23503') {
    return {
      success: false,
      error: 'Kategori tidak dapat dihapus karena masih digunakan oleh item bahan baku.',
    }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus kategori.') }
  return { success: true, error: null }
}

export async function createUnit(input: UnitInput): Promise<MasterMutation> {
  const parsed = unitInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Satuan tidak valid' }
  const { error } = await supabase.from('units').insert({
    name: parsed.data.name,
    symbol: parsed.data.symbol,
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan satuan.') }
  return { success: true, error: null }
}

export async function updateUnit(id: string, input: UnitInput): Promise<MasterMutation> {
  const parsed = unitInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Satuan tidak valid' }
  const { error } = await supabase.from('units').update({
    name: parsed.data.name,
    symbol: parsed.data.symbol,
  }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan satuan.') }
  return { success: true, error: null }
}

export async function deleteUnit(id: string): Promise<MasterMutation> {
  const { error } = await supabase.from('units').delete().eq('id', id)
  if (error?.code === '23503') {
    return {
      success: false,
      error: 'Satuan tidak dapat dihapus karena masih digunakan oleh item atau konversi.',
    }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus satuan.') }
  return { success: true, error: null }
}

export async function createVendor(input: VendorInput): Promise<MasterMutation> {
  const parsed = vendorInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Vendor tidak valid' }
  const { error } = await supabase.from('vendors').insert({
    name: parsed.data.name,
    contact_person: blankToNull(parsed.data.contactPerson),
    phone: blankToNull(parsed.data.phone),
    address: blankToNull(parsed.data.address),
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan vendor.') }
  return { success: true, error: null }
}

export async function updateVendor(id: string, input: VendorInput): Promise<MasterMutation> {
  const parsed = vendorInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Vendor tidak valid' }
  const { error } = await supabase.from('vendors').update({
    name: parsed.data.name,
    contact_person: blankToNull(parsed.data.contactPerson),
    phone: blankToNull(parsed.data.phone),
    address: blankToNull(parsed.data.address),
  }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan vendor.') }
  return { success: true, error: null }
}

export async function setVendorActive(id: string, isActive: boolean): Promise<MasterMutation> {
  const { error } = await supabase.from('vendors').update({ is_active: isActive }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status vendor.') }
  return { success: true, error: null }
}

export async function deleteVendor(id: string): Promise<MasterMutation> {
  const { error } = await supabase.from('vendors').delete().eq('id', id)
  if (error?.code === '23503') {
    return {
      success: false,
      error: 'Vendor tidak dapat dihapus karena masih digunakan pada data penerimaan atau pembelian.',
    }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus vendor.') }
  return { success: true, error: null }
}

export async function createItem(input: ItemInput): Promise<MasterMutation> {
  const parsed = itemInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Item tidak valid' }
  const { error } = await supabase.from('items').insert({
    code: parsed.data.code.toUpperCase(),
    name: parsed.data.name,
    category_id: parsed.data.categoryId,
    base_unit_id: parsed.data.baseUnitId,
    min_stock_alert: parsed.data.minStockAlert,
    default_unit_cost: parsed.data.defaultUnitCost,
    monthly_usage_limit: parsed.data.monthlyUsageLimit,
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan item.') }
  return { success: true, error: null }
}

// Buat item versi barista: tanpa harga acuan (default 0) dan tanpa batas
// pemakaian (NULL). Kedua kolom itu Finance/ADMIN-only (doc 03) dan dijaga
// trigger DB trg_item_barista_restricted_columns.
export async function createItemBasic(input: ItemBasicInput): Promise<MasterMutation> {
  const parsed = itemBasicInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Item tidak valid' }
  const { error } = await supabase.from('items').insert({
    code: parsed.data.code.toUpperCase(),
    name: parsed.data.name,
    category_id: parsed.data.categoryId,
    base_unit_id: parsed.data.baseUnitId,
    min_stock_alert: parsed.data.minStockAlert,
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan item.') }
  return { success: true, error: null }
}

export async function updateItem(id: string, input: ItemInput): Promise<MasterMutation> {
  const parsed = itemInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Item tidak valid' }
  const { error } = await supabase.from('items').update({
    code: parsed.data.code.toUpperCase(),
    name: parsed.data.name,
    category_id: parsed.data.categoryId,
    base_unit_id: parsed.data.baseUnitId,
    min_stock_alert: parsed.data.minStockAlert,
    default_unit_cost: parsed.data.defaultUnitCost,
    monthly_usage_limit: parsed.data.monthlyUsageLimit,
  }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan item.') }
  return { success: true, error: null }
}

// Ubah item versi barista: hanya kolom non-keuangan. Harga acuan dan batas
// pemakaian TIDAK dikirim sama sekali (nilai lama tetap), dan trigger DB
// menolak bila ada yang mencoba mengubahnya lewat API langsung.
export async function updateItemBasic(id: string, input: ItemBasicInput): Promise<MasterMutation> {
  const parsed = itemBasicInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Item tidak valid' }
  const { error } = await supabase.from('items').update({
    code: parsed.data.code.toUpperCase(),
    name: parsed.data.name,
    category_id: parsed.data.categoryId,
    base_unit_id: parsed.data.baseUnitId,
    min_stock_alert: parsed.data.minStockAlert,
  }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan item.') }
  return { success: true, error: null }
}

export async function setItemActive(id: string, isActive: boolean): Promise<MasterMutation> {
  const { error } = await supabase.from('items').update({ is_active: isActive }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status item.') }
  return { success: true, error: null }
}

export async function deleteItem(id: string): Promise<MasterMutation> {
  const { error } = await supabase.from('items').delete().eq('id', id)
  if (error?.code === '23503') {
    return {
      success: false,
      error: 'Item tidak dapat dihapus karena masih digunakan pada transaksi stok, shift, atau pembelian.',
    }
  }
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus item.') }
  return { success: true, error: null }
}

export async function createConversion(input: ConversionInput): Promise<MasterMutation> {
  const parsed = conversionInputSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Konversi tidak valid' }
  const { error } = await supabase.from('item_unit_conversions').insert({
    item_id: parsed.data.itemId,
    from_unit_id: parsed.data.fromUnitId,
    to_unit_id: parsed.data.baseUnitId,
    multiplier: parsed.data.multiplier,
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan konversi satuan.') }
  return { success: true, error: null }
}

export async function deleteConversion(id: string): Promise<MasterMutation> {
  const { error } = await supabase.from('item_unit_conversions').delete().eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus konversi satuan.') }
  return { success: true, error: null }
}
