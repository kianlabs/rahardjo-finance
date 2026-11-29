import { supabase } from '../../supabase'
import { purchaseSettlement } from '../calc'
import {
  blankToNull,
  paymentInputSchema,
  purchaseInputSchema,
  purchaseStatusSchema,
} from '../schema'
import {
  currentUserId,
  formatDbError,
  relationName,
  requireNumber,
  type MutationResult,
} from './shared'

export interface PurchaseLineRow {
  id: string
  itemId: string
  itemName: string
  quantity: number
  unitPrice: number
  lineTotal: number
}

export interface PaymentRow {
  id: string
  paidOn: string
  amount: number
  reference: string | null
}

export interface PurchaseRow {
  id: string
  vendorName: string
  purchasedOn: string
  status: 'DRAFT' | 'ORDERED' | 'CLOSED'
  notes: string | null
  lines: PurchaseLineRow[]
  payments: PaymentRow[]
  lineTotal: number
  paidTotal: number
  outstanding: number
  overpaid: number
}

export interface NamedOption {
  id: string
  name: string
}

export async function listPurchaseOptions(): Promise<{
  data: { vendors: NamedOption[]; items: NamedOption[] } | null
  error: string | null
}> {
  const [vendorsRes, itemsRes] = await Promise.all([
    supabase.from('vendors').select('id, name').eq('is_active', true).order('name', { ascending: true }),
    supabase.from('items').select('id, name').eq('is_active', true).order('name', { ascending: true }),
  ])
  if (vendorsRes.error) return { data: null, error: formatDbError(vendorsRes.error, 'Gagal memuat vendor.') }
  if (itemsRes.error) return { data: null, error: formatDbError(itemsRes.error, 'Gagal memuat item.') }
  return {
    data: {
      vendors: (vendorsRes.data ?? []).map((row) => ({ id: String(row.id), name: String(row.name) })),
      items: (itemsRes.data ?? []).map((row) => ({ id: String(row.id), name: String(row.name) })),
    },
    error: null,
  }
}

export async function listPurchases(): Promise<{ data: PurchaseRow[] | null; error: string | null }> {
  const { data, error } = await supabase
    .from('purchases')
    .select(
      'id, purchased_on, status, notes, vendors(name), purchase_lines(id, item_id, quantity, unit_price, line_total, items(name)), payments(id, paid_on, amount, reference)',
    )
    .order('purchased_on', { ascending: false })

  if (error) return { data: null, error: formatDbError(error, 'Gagal memuat pembelian.') }

  const rows: PurchaseRow[] = []
  for (const row of data ?? []) {
    const status = purchaseStatusSchema.safeParse(row.status)
    if (!status.success) return { data: null, error: 'Status pembelian dari database tidak dikenali.' }

    const lines: PurchaseLineRow[] = []
    for (const line of (row.purchase_lines ?? []) as Array<{
      id: string
      item_id: string
      quantity: unknown
      unit_price: unknown
      line_total: unknown
      items: { name: string } | { name: string }[] | null
    }>) {
      const quantity = requireNumber(line.quantity)
      const unitPrice = requireNumber(line.unit_price)
      const lineTotal = requireNumber(line.line_total)
      if (quantity === null || unitPrice === null || lineTotal === null) {
        return { data: null, error: 'Rincian pembelian dari database tidak bisa dibaca.' }
      }
      lines.push({
        id: String(line.id),
        itemId: String(line.item_id),
        itemName: relationName(line.items) || 'Item',
        quantity,
        unitPrice,
        lineTotal,
      })
    }

    const payments: PaymentRow[] = []
    for (const payment of (row.payments ?? []) as Array<{
      id: string
      paid_on: string
      amount: unknown
      reference: string | null
    }>) {
      const amount = requireNumber(payment.amount)
      if (amount === null) return { data: null, error: 'Pembayaran dari database tidak bisa dibaca.' }
      payments.push({
        id: String(payment.id),
        paidOn: String(payment.paid_on),
        amount,
        reference: payment.reference ? String(payment.reference) : null,
      })
    }

    const lineTotal = lines.reduce((total, line) => total + line.lineTotal, 0)
    const paidTotal = payments.reduce((total, payment) => total + payment.amount, 0)
    const settlement = purchaseSettlement(lineTotal, paidTotal)
    rows.push({
      id: String(row.id),
      vendorName: relationName(row.vendors as { name: string } | { name: string }[] | null) || 'Vendor',
      purchasedOn: String(row.purchased_on),
      status: status.data,
      notes: row.notes ? String(row.notes) : null,
      lines,
      payments,
      lineTotal,
      paidTotal,
      outstanding: settlement.outstanding,
      overpaid: settlement.overpaid,
    })
  }
  return { data: rows, error: null }
}

export async function createPurchase(input: unknown): Promise<MutationResult> {
  const parsed = purchaseInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Pembelian tidak valid.' }
  }
  const user = await currentUserId()
  if ('error' in user) return { success: false, error: user.error }

  const { data: purchase, error: purchaseError } = await supabase
    .from('purchases')
    .insert({
      vendor_id: parsed.data.vendorId,
      purchased_on: parsed.data.purchasedOn,
      status: 'DRAFT',
      notes: blankToNull(parsed.data.notes),
      created_by: user.id,
    })
    .select('id')
    .single()

  if (purchaseError || !purchase) {
    return { success: false, error: formatDbError(purchaseError, 'Gagal menyimpan pembelian.') }
  }

  const { error: lineError } = await supabase.from('purchase_lines').insert(
    parsed.data.lines.map((line) => ({
      purchase_id: purchase.id,
      item_id: line.itemId,
      quantity: line.quantity,
      unit_price: line.unitPrice,
    })),
  )
  if (lineError) {
    return {
      success: false,
      error: `Pembelian tersimpan tanpa rincian. ${formatDbError(lineError, 'Gagal menyimpan rincian pembelian.')}`,
    }
  }
  return { success: true, error: null }
}

export async function updatePurchaseStatus(purchaseId: string, status: unknown): Promise<MutationResult> {
  const parsed = purchaseStatusSchema.safeParse(status)
  if (!parsed.success) return { success: false, error: 'Status pembelian tidak valid.' }
  const { error } = await supabase.from('purchases').update({ status: parsed.data }).eq('id', purchaseId)
  if (error) return { success: false, error: formatDbError(error, 'Gagal mengubah status pembelian.') }
  return { success: true, error: null }
}

export async function createPayment(input: unknown): Promise<MutationResult> {
  const parsed = paymentInputSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || 'Pembayaran tidak valid.' }
  }
  const { error } = await supabase.from('payments').insert({
    purchase_id: parsed.data.purchaseId,
    paid_on: parsed.data.paidOn,
    amount: parsed.data.amount,
    reference: blankToNull(parsed.data.reference),
  })
  if (error) return { success: false, error: formatDbError(error, 'Gagal menyimpan pembayaran.') }
  return { success: true, error: null }
}

export async function deletePurchase(purchaseId: string): Promise<MutationResult> {
  const { error: paymentError } = await supabase.from('payments').delete().eq('purchase_id', purchaseId)
  if (paymentError) {
    return { success: false, error: formatDbError(paymentError, 'Gagal menghapus riwayat pembayaran pembelian.') }
  }
  const { error: lineError } = await supabase.from('purchase_lines').delete().eq('purchase_id', purchaseId)
  if (lineError) {
    return { success: false, error: formatDbError(lineError, 'Gagal menghapus rincian pembelian.') }
  }
  const { error } = await supabase.from('purchases').delete().eq('id', purchaseId)
  if (error) return { success: false, error: formatDbError(error, 'Gagal menghapus pembelian.') }
  return { success: true, error: null }
}
