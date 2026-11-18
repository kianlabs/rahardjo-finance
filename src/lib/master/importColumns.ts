import type { ColumnSpec } from './importTable'
import type { ImportDataset } from './importTypes'

export const CATEGORY_COLUMNS: ColumnSpec[] = [{ key: 'nama', headers: ['nama'], label: 'Nama', required: true }]

export const VENDOR_COLUMNS: ColumnSpec[] = [
  { key: 'nama', headers: ['nama'], label: 'Nama', required: true },
  { key: 'kontak', headers: ['kontak'], label: 'Kontak', required: false },
  { key: 'telepon', headers: ['telepon', 'telp', 'no telepon'], label: 'Telepon', required: false },
  { key: 'alamat', headers: ['alamat'], label: 'Alamat', required: false },
]

export const ITEM_COLUMNS: ColumnSpec[] = [
  { key: 'kode', headers: ['kode', 'kode item'], label: 'Kode', required: true },
  { key: 'nama', headers: ['nama', 'nama item'], label: 'Nama', required: true },
  { key: 'kategori', headers: ['kategori'], label: 'Kategori', required: true },
  { key: 'satuan', headers: ['satuan', 'satuan dasar'], label: 'Satuan', required: true },
  { key: 'stok', headers: ['stok minimum', 'stok min'], label: 'Stok minimum', required: false },
  { key: 'harga', headers: ['harga acuan'], label: 'Harga acuan', required: false },
  {
    key: 'batas',
    headers: ['batas pemakaian per bulan', 'batas pemakaian bulanan', 'batas pemakaian'],
    label: 'Batas pemakaian per bulan',
    required: false,
  },
]

export const COLUMNS_BY_DATASET: Record<ImportDataset, ColumnSpec[]> = {
  kategori: CATEGORY_COLUMNS,
  vendor: VENDOR_COLUMNS,
  item: ITEM_COLUMNS,
}
