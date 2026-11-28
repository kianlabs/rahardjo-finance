import type { ExportCell, ExportTable } from '@/lib/export/tables'
import { downloadXlsx } from '@/lib/export/xlsx'

export const TEMPLATE_FILENAME = 'template-impor-master-data.xlsx'

function instructions(unitSymbols: string[]): ExportCell[][] {
  const units = unitSymbols.length > 0 ? unitSymbols.join(', ') : 'gr, ml, pcs'
  return [
    ['', 'CARA PAKAI'],
    [1, 'Isi data di sheet Kategori, Vendor, atau Item mulai dari baris 3 (di bawah baris [CONTOH]).'],
    [2, 'Baris bertanda [CONTOH] dilewati otomatis saat impor — tidak perlu dihapus.'],
    [3, 'Jangan ubah nama sheet dan judul kolom di baris 1 (huruf besar/kecil boleh berbeda).'],
    [4, 'Sheet yang tidak dipakai boleh dibiarkan atau dihapus.'],
    [5, 'Urutan impor: Kategori dulu, lalu Vendor, lalu Item. Item boleh memakai kategori dari sheet Kategori.'],
    ['', 'ATURAN PER SHEET'],
    [6, 'Kategori — Wajib: Nama. Boleh kosong: tidak ada.'],
    [7, 'Vendor — Wajib: Nama. Boleh kosong: Kontak, Telepon, Alamat.'],
    [
      8,
      'Item — Wajib: Kode, Nama, Kategori, Satuan. Boleh kosong: Stok minimum (0), Harga acuan (0), Batas pemakaian per bulan (tanpa batas).',
    ],
    [9, 'Kode item: huruf, angka, garis bawah (_), atau tanda hubung (-), maksimal 32 karakter.'],
    [10, `Satuan harus simbol satuan yang sudah ada (tidak dibuat lewat impor). Tersedia: ${units}.`],
    ['', 'FORMAT ANGKA'],
    [11, 'Isi angka murni tanpa "Rp" dan tanpa titik ribuan (contoh: 150000).'],
    [12, 'Rumus tidak dihitung, isi dengan nilai biasa. (Info tambahan: importer juga mengerti format Indonesia 1.500,5.)'],
    ['', 'BATAS'],
    [13, 'Impor hanya menambah data baru; nama atau kode yang sudah ada (duplikat) ditolak.'],
    [14, 'Satu sheet diimpor penuh atau tidak sama sekali: satu baris salah menahan seluruh sheet.'],
    [15, 'Format file .xlsx atau .csv, maksimal 2 MB, maksimal 500 baris data per sheet.'],
    [16, 'Satuan konversi dan data transaksi (stok, pembelian, laporan shift) tidak bisa diimpor di sini.'],
  ]
}

export function buildTemplateTables(unitSymbols: string[] = []): ExportTable[] {
  return [
    { name: 'Petunjuk', headers: ['No', 'Aturan'], rows: instructions(unitSymbols) },
    {
      name: 'Kategori',
      headers: ['Nama'],
      rows: [['[CONTOH] Bahan Baku']],
    },
    {
      name: 'Vendor',
      headers: ['Nama', 'Kontak', 'Telepon', 'Alamat'],
      rows: [['[CONTOH] Roastery Nusantara', 'Budi Santoso', '081234567890', 'Jl. Kemang Raya No. 12, Jakarta Selatan']],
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
      rows: [['ESP01', '[CONTOH] Espresso Blend', 'Bahan Baku', 'gr', 500, 185000, 20000]],
    },
  ]
}

export async function downloadImportTemplate(unitSymbols: string[] = []): Promise<void> {
  await downloadXlsx(TEMPLATE_FILENAME, buildTemplateTables(unitSymbols))
}
