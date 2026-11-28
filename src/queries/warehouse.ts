import { useQuery } from '@tanstack/react-query'

import { fetchReceiptFormOptions, listRecentReceipts } from '@/lib/data/receipts'
import { fetchStocktakeFormOptions, listStocktakes } from '@/lib/data/stocktake'
import { unwrap } from './unwrap'

export const warehouseKeys = {
  all: ['warehouse'] as const,
  receipts: () => ['warehouse', 'receipts'] as const,
  receiptOptions: () => ['warehouse', 'receipt-options'] as const,
  stocktakes: (onlyPosted?: boolean) =>
    onlyPosted === undefined
      ? (['warehouse', 'stocktakes'] as const)
      : (['warehouse', 'stocktakes', onlyPosted] as const),
  stocktakeOptions: () => ['warehouse', 'stocktake-options'] as const,
}

export function useReceiptsQuery() {
  return useQuery({
    queryKey: warehouseKeys.receipts(),
    queryFn: () => unwrap(listRecentReceipts(), 'Gagal memuat daftar penerimaan barang.'),
  })
}

export function useReceiptOptionsQuery() {
  return useQuery({
    queryKey: warehouseKeys.receiptOptions(),
    queryFn: () => unwrap(fetchReceiptFormOptions(), 'Gagal memuat opsi penerimaan barang.'),
  })
}

export function useStocktakesQuery(onlyPosted: boolean) {
  return useQuery({
    queryKey: warehouseKeys.stocktakes(onlyPosted),
    queryFn: () => unwrap(listStocktakes(onlyPosted), 'Gagal memuat daftar stok opname.'),
  })
}

export function useStocktakeOptionsQuery(enabled: boolean) {
  return useQuery({
    queryKey: warehouseKeys.stocktakeOptions(),
    queryFn: () => unwrap(fetchStocktakeFormOptions(), 'Gagal memuat form stok opname.'),
    enabled,
  })
}
