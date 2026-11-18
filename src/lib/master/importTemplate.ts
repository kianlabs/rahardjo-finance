import type { ExportTable } from '@/lib/export/tables'
import { downloadXlsx } from '@/lib/export/xlsx'

export const TEMPLATE_FILENAME = 'template-impor-master-data.xlsx'

function instructions(unitSymbols: string[]): string[][] {
  const units = unitSymbols.length > 0 ? unitSymbols.join(', ') : 'gr, ml, pcs'
  return [
    ['Isi sheet Kategori, Vendor, dan Item. Sheet yang tidak dipakai boleh dikosongkan atau dihapus.'],
    ['Urutan: Kategori dulu, lalu Vendor, lalu Item. Item boleh memakai kategori yang ada di sheet Kategori.'],
    ['Baris 2 di setiap sheet adalah CONTOH. Hapus atau ganti sebelum mengunggah.'],
    ['Jangan ubah nama sheet dan judul kolom di baris 1 (huruf besar/kecil boleh berbeda).'],
    ['Impor hanya MENAMBAH data. Data yang sudah ada tidak diubah, jadi nama atau kode yang sama ditolak.'],
    ['Satu sheet diimpor penuh atau tidak sama sekali: satu baris salah menahan seluruh sheet.'],
    ['Batas: file maksimal 2 MB, maksimal 500 baris data per sheet. Format .xlsx atau .csv.'],
    ['Satuan diisi dengan simbol satuan yang sudah ada (tidak dibuat lewat impor).'],
    [`Satuan yang tersedia: ${units}`],
    ['Kode item: huruf, angka, garis bawah, atau tanda hubung, maksimal 32 karakter.'],
    ['Stok minimum dan Harga acuan boleh dikosongkan (dianggap 0). Batas pemakaian boleh kosong (tanpa batas).'],
    ['Angka boleh ditulis 1500,5 atau 1.500,5 atau 1500.5. Rumus tidak dihitung, isi dengan nilai biasa.'],
    ['Angka memakai format Indonesia: titik untuk ribuan, koma untuk desimal (1.500,5).'],
    ['Satuan konversi dan data transaksi (stok, pembelian, laporan shift) tidak bisa diimpor.'],
  ]
}

export function buildTemplateTables(unitSymbols: string[] = []): ExportTable[] {
  return [
    { name: 'Petunjuk', headers: ['Petunjuk impor master data'], rows: instructions(unitSymbols) },
    {
      name: 'Kategori',
      headers: ['Nama'],
      rows: [['Contoh kategori (hapus baris ini)']],
    },
    {
      name: 'Vendor',
      headers: ['Nama', 'Kontak', 'Telepon', 'Alamat'],
      rows: [['Contoh vendor (hapus baris ini)', 'Nama kontak', '08123456789', 'Alamat vendor']],
    },
    {
      name: 'Item',
      headers: [
        'Kode',
        'Nama',
        'Kategori',
        'Satuan',
        'Stok minimum',
        'Harga acuan',
        'Batas pemakaian per bulan',
      ],
      rows: [['CONTOH01', 'Contoh item (hapus baris ini)', 'Contoh kategori (hapus baris ini)', 'gr', 500, 150, 20000]],
    },
  ]
}

export async function downloadImportTemplate(unitSymbols: string[] = []): Promise<void> {
  await downloadXlsx(TEMPLATE_FILENAME, buildTemplateTables(unitSymbols))
}
