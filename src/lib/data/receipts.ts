import { supabase } from '../supabase'
import {
  resolveConversionFactor,
  validateReceiptInput,
  type ReceiptValidationOptions,
} from '../warehouse/receiptSchema'

export interface ReceiptSummary {
  id: string
  receiptNumber: string
  vendorName: string
  invoiceNumber: string | null
  receivedDate: string
  status: string
  lineCount: number
}

export interface ReceiptVendorOption {
  id: string
  name: string
}

export interface ReceiptItemOption {
  id: string
  code: string
  name: string
  baseUnitId: string
}

export interface ReceiptUnitOption {
  id: string
  name: string
  symbol: string
}

export interface ReceiptConversionOption {
  itemId: string
  fromUnitId: string
  multiplier: number
}

export interface ReceiptFormOptions {
  vendors: ReceiptVendorOption[]
  items: ReceiptItemOption[]
  units: ReceiptUnitOption[]
  conversions: ReceiptConversionOption[]
}

export interface ReceiptListResult {
  data: ReceiptSummary[] | null
  error: string | null
}

export interface ReceiptOptionsResult {
  data: ReceiptFormOptions | null
  error: string | null
}

export interface ReceiptMutationResult {
  success: boolean
  error: string | null
  receiptId?: string
  receiptNumber?: string
}

interface DbError {
  message?: string
  code?: string
}

interface ReceiptListRow {
  id: string
  receipt_number: string
  invoice_number: string | null
  received_date: string
  status: string
  vendors: { name: string } | { name: string }[] | null
  goods_receipt_lines: { id: string }[] | null
}

const RECEIPT_LIST_COLS =
  'id, receipt_number, invoice_number, received_date, status, vendors(name), goods_receipt_lines(id)'

function formatDbError(error: DbError | null, fallback: string): string {
  const message = error?.message?.trim() ?? ''
  if (error?.code === '23505') {
    return 'Nomor penerimaan sudah digunakan. Coba simpan lagi.'
  }
  if (error?.code === '23503') {
    return 'Vendor, item, satuan, atau lokasi yang dipilih tidak ditemukan.'
  }
  if (/row-level security/i.test(message)) {
    return 'Akses ditolak: hanya ADMIN yang berhak mengubah penerimaan barang.'
  }
  return message || fallback
}

function vendorName(vendors: ReceiptListRow['vendors']): string {
  if (Array.isArray(vendors)) return vendors[0]?.name || 'Vendor'
  return vendors?.name || 'Vendor'
}

function buildReceiptNumber(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
  return `RCV-${year}${month}${day}-${suffix}`
}

export async function listRecentReceipts(limit = 20): Promise<ReceiptListResult> {
  try {
    const { data, error } = await supabase
      .from('goods_receipts')
      .select(RECEIPT_LIST_COLS)
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) {
      return { data: null, error: formatDbError(error, 'Gagal memuat daftar penerimaan barang.') }
    }

    const rows = (data || []) as unknown as ReceiptListRow[]
    return {
      data: rows.map((row) => ({
        id: row.id,
        receiptNumber: row.receipt_number,
        vendorName: vendorName(row.vendors),
        invoiceNumber: row.invoice_number,
        receivedDate: row.received_date,
        status: row.status,
        lineCount: row.goods_receipt_lines?.length ?? 0,
      })),
      error: null,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memuat penerimaan barang.'
    return { data: null, error: message }
  }
}

export async function fetchReceiptFormOptions(): Promise<ReceiptOptionsResult> {
  try {
    const [vendorsRes, itemsRes, unitsRes, conversionsRes] = await Promise.all([
      supabase.from('vendors').select('id, name').eq('is_active', true).order('name', { ascending: true }),
      supabase
        .from('items')
        .select('id, code, name, base_unit_id')
        .eq('is_active', true)
        .order('name', { ascending: true }),
      supabase.from('units').select('id, name, symbol').order('name', { ascending: true }),
      supabase.from('item_unit_conversions').select('item_id, from_unit_id, multiplier'),
    ])

    if (vendorsRes.error) {
      return { data: null, error: formatDbError(vendorsRes.error, 'Gagal memuat vendor.') }
    }
    if (itemsRes.error) {
      return { data: null, error: formatDbError(itemsRes.error, 'Gagal memuat item.') }
    }
    if (unitsRes.error) {
      return { data: null, error: formatDbError(unitsRes.error, 'Gagal memuat satuan.') }
    }
    if (conversionsRes.error) {
      return { data: null, error: formatDbError(conversionsRes.error, 'Gagal memuat konversi satuan.') }
    }

    const conversions: ReceiptConversionOption[] = []
    for (const row of conversionsRes.data || []) {
      const multiplier = Number(row.multiplier)
      if (!Number.isFinite(multiplier)) continue
      conversions.push({
        itemId: row.item_id,
        fromUnitId: row.from_unit_id,
        multiplier,
      })
    }

    return {
      data: {
        vendors: (vendorsRes.data || []) as ReceiptVendorOption[],
        items: ((itemsRes.data || []) as { id: string; code: string; name: string; base_unit_id: string }[]).map(
          (item) => ({
            id: item.id,
            code: item.code,
            name: item.name,
            baseUnitId: item.base_unit_id,
          })
        ),
        units: (unitsRes.data || []) as ReceiptUnitOption[],
        conversions,
      },
      error: null,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan sistem saat memuat form penerimaan.'
    return { data: null, error: message }
  }
}

export async function createDraftReceipt(
  input: unknown,
  options: ReceiptValidationOptions = {}
): Promise<ReceiptMutationResult> {
  const parsed = validateReceiptInput(input, options)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Data penerimaan tidak valid.' }
  }

  try {
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) {
      return {
        success: false,
        error: formatDbError(userError, 'Akses ditolak: pengguna belum login.'),
      }
    }

    const { data: location, error: locationError } = await supabase
      .from('storage_locations')
      .select('id')
      .eq('code', 'WH_MAIN')
      .eq('is_active', true)
      .maybeSingle()

    if (locationError) {
      return { success: false, error: formatDbError(locationError, 'Gagal memuat Gudang Utama.') }
    }
    if (!location) {
      return { success: false, error: 'Lokasi tujuan penerimaan barang harus Gudang Utama (WH_MAIN).' }
    }

    const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))]
    const [itemsRes, conversionsRes] = await Promise.all([
      supabase.from('items').select('id, base_unit_id').in('id', itemIds),
      supabase.from('item_unit_conversions').select('item_id, from_unit_id, multiplier').in('item_id', itemIds),
    ])

    if (itemsRes.error) {
      return { success: false, error: formatDbError(itemsRes.error, 'Gagal memuat item penerimaan.') }
    }
    if (conversionsRes.error) {
      return { success: false, error: formatDbError(conversionsRes.error, 'Gagal memuat konversi satuan.') }
    }

    const baseUnits = new Map<string, string>()
    for (const item of itemsRes.data || []) {
      baseUnits.set(item.id, item.base_unit_id)
    }

    const lineRows = []
    for (const line of parsed.data.lines) {
      const conversions = (conversionsRes.data || [])
        .filter((conversion) => conversion.item_id === line.itemId)
        .map((conversion) => ({
          fromUnitId: conversion.from_unit_id,
          multiplier: Number(conversion.multiplier),
        }))
      const resolved = resolveConversionFactor(baseUnits.get(line.itemId) ?? null, line.unitId, conversions)
      if ('error' in resolved) {
        return { success: false, error: resolved.error }
      }
      lineRows.push({
        item_id: line.itemId,
        received_quantity: line.quantity,
        received_unit_id: line.unitId,
        conversion_factor: resolved.conversionFactor,
        unit_price: line.unitPrice ?? 0,
      })
    }

    const receiptNumber = buildReceiptNumber()
    const { data: receipt, error: receiptError } = await supabase
      .from('goods_receipts')
      .insert({
        receipt_number: receiptNumber,
        vendor_id: parsed.data.vendorId,
        destination_location_id: location.id,
        invoice_number: parsed.data.invoiceNumber?.trim() || null,
        received_date: parsed.data.receivedDate,
        received_by: userData.user.id,
        status: 'DRAFT',
        notes: parsed.data.notes?.trim() || null,
      })
      .select('id, receipt_number')
      .single()

    if (receiptError || !receipt) {
      return { success: false, error: formatDbError(receiptError, 'Gagal menyimpan draf penerimaan.') }
    }

    const { error: linesError } = await supabase.from('goods_receipt_lines').insert(
      lineRows.map((line) => ({
        ...line,
        receipt_id: receipt.id,
      }))
    )

    if (linesError) {
      await supabase.from('goods_receipts').delete().eq('id', receipt.id).eq('status', 'DRAFT')
      return { success: false, error: formatDbError(linesError, 'Gagal menyimpan rincian penerimaan.') }
    }

    return {
      success: true,
      error: null,
      receiptId: receipt.id,
      receiptNumber: receipt.receipt_number,
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat menyimpan penerimaan.'
    return { success: false, error: message }
  }
}

export async function postGoodsReceipt(receiptId: string): Promise<ReceiptMutationResult> {
  if (!receiptId) {
    return { success: false, error: 'Penerimaan barang tidak ditemukan.' }
  }

  try {
    const { error } = await supabase.rpc('post_goods_receipt', { p_receipt_id: receiptId })
    if (error) {
      return { success: false, error: formatDbError(error, 'Gagal memposting penerimaan barang.') }
    }
    return { success: true, error: null, receiptId }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat memposting penerimaan.'
    return { success: false, error: message }
  }
}

export async function deleteGoodsReceipt(receiptId: string): Promise<ReceiptMutationResult> {
  if (!receiptId) {
    return { success: false, error: 'Penerimaan barang tidak ditemukan.' }
  }

  try {
    const { error } = await supabase
      .from('goods_receipts')
      .delete()
      .eq('id', receiptId)
      .eq('status', 'DRAFT')
    if (error) {
      return { success: false, error: formatDbError(error, 'Gagal menghapus draf penerimaan barang.') }
    }
    return { success: true, error: null, receiptId }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kegagalan jaringan saat menghapus penerimaan.'
    return { success: false, error: message }
  }
}
