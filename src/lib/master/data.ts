import { supabase } from '../supabase'
import {
  categoryInputSchema,
  conversionInputSchema,
  itemInputSchema,
  unitInputSchema,
  vendorInputSchema,
  type CategoryInput,
  type ConversionInput,
  type ItemInput,
  type UnitInput,
  type VendorInput,
} from './schema'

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

interface DbError {
  message?: string
  code?: string
}

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed ? trimmed : null
}

function formatDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Data yang sama sudah ada. Gunakan nama atau kode yang lain.'
  }
  if (error?.code === '23503') {
    return 'Pilihan kategori, satuan, atau item tidak ditemukan.'
  }
  if (/row-level security/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengubah master data.'
  }
  return message || fallback
}

export async function fetchMasterCatalog(): Promise<MasterResult<MasterCatalog>> {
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
    supabase.rpc('get_item_costs'),
  ])

  const failed = [categories.error, units.error, vendors.error, items.error, conversions.error, costs.error].find(Boolean)
  if (failed) {
    return { data: null, error: formatDbError(failed, 'Gagal memuat master data.') }
  }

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
          ((costs.data ?? []) as Array<{ item_id: string; default_unit_cost: number }>).find(
            (cost) => cost.item_id === row.id
          )?.default_unit_cost ?? 0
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

export async function setVendorActive(id: string, isActive: boolean): Promise<MasterMutation> {
  const { error } = await supabase.from('vendors').update({ is_active: isActive }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status vendor.') }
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

export async function setItemActive(id: string, isActive: boolean): Promise<MasterMutation> {
  const { error } = await supabase.from('items').update({ is_active: isActive }).eq('id', id)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status item.') }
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
