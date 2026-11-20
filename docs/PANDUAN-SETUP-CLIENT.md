# Panduan Setup Awal Rahardjo Finance

**Alamat:** https://rahardjo-finance.pages.dev
**Login:** username + PIN 6 digit. Username ditulis tanpa `@staff.rahardjo.app`.

## Sebelum mulai (hanya Owner/Finance)

1. Login sebagai `admin`, lalu buka menu pengguna di pojok kiri bawah dan pilih **Ubah PIN**. Ganti PIN awal dengan PIN yang hanya Anda yang tahu.
2. Buka **Pengguna → Tambah akun** untuk membuat akun barista, satu akun per orang. Isi nama lengkap, username, peran **Barista**, dan PIN awal. Berikan PIN secara langsung, jangan lewat chat. Akun `tes` bisa dinonaktifkan kalau tidak dipakai.

> Urutan di bawah penting. Setiap langkah bergantung pada langkah sebelumnya.

## Langkah 1: Isi data barang (Master Data)

Buka **Master Data**. Enam satuan (gr, ml, pcs, dan lain-lain) sudah tersedia.

1. Tab **Kategori**: tambah kategori, misalnya Biji Kopi, Dairy, Sirup, Kemasan.
2. Tab **Vendor**: tambah pemasok.
3. Tab **Item**: tambah tiap bahan lewat **Tambah item**. Isi:
   - **Kode** dan **Nama**
   - **Kategori** dan **Satuan dasar** (biji kopi gr, susu ml, gelas pcs)
   - **Stok minimum**: batas peringatan stok menipis
   - **Batas pemakaian / bulan** (opsional): batas pemakaian bulanan item itu
4. Alternatif untuk banyak item: **Unduh template**, isi di Excel (sheet Kategori, Vendor, Item), lalu **Impor dari Excel**. Impor hanya menambah data. Item yang sudah ada tidak ditimpa.

Kalau barang dibeli dalam satuan lain (misalnya karung 25 kg padahal satuan dasar gr), isi di tab **Konversi**.

## Langkah 2: Catat barang masuk (Gudang → Penerimaan barang)

Dilakukan Owner/Finance. Tanpa langkah ini sistem tidak tahu harga beli, jadi HPP tidak bisa dihitung.

1. Buka **Gudang & Stok → Penerimaan barang → Catat penerimaan**.
2. Pilih vendor, lalu isi **rincian barang**: item, jumlah, satuan, dan **harga satuan**. Harga satuan wajib diisi.
3. **Simpan draf**, periksa, lalu **Posting**. Setelah diposting, stok Gudang Utama bertambah dan dokumen tidak bisa diubah.

## Langkah 3: Hitung fisik stok (Stock opname)

Dilakukan **sekali** sebelum hari pertama pakai, setelah toko tutup. Barista dan Finance menghitung bersama.

1. Hitung barang **yang benar-benar ada**, gudang dan bar terpisah, dengan satuan dasar item.
2. Buka **Gudang & Stok → Stock opname → Catat stok opname**.
3. Pilih **lokasi** (Gudang Utama atau Meja Bar), isi tanggal dan alasan, lalu masukkan hasil hitung tiap item.
4. **Simpan draf**, lalu **Posting**. Saldo sistem langsung menjadi angka hitungan Anda.

Stok awal Shift 1 di hari pertama diambil otomatis dari hasil ini. Pencatatan stock opname dilakukan akun ADMIN.

## Langkah 4: Pindahkan stok ke bar

Saat barista mengambil bahan dari gudang ke bar, catat dulu di **Gudang & Stok → Stok → Ambil ke bar**. Pilih item dan jumlah, lalu **Kirim transfer**. Yang tidak dicatat di sini tidak bisa dilaporkan sebagai "Masuk" di laporan shift.

## Langkah 5: Laporan shift (Barista, tiap shift)

1. Buka **Laporan Shift**. Pilih tanggal dan **Shift 1** atau **Shift 2**.
2. Tekan **Mulai buat draf shift**. **Stok awal terisi otomatis** dan tidak bisa diubah.
3. Isi per bahan:
   - **Masuk 1/2**: bahan yang diambil dari gudang (transfernya harus sudah dicatat)
   - **Terjual**: dipakai untuk penjualan
   - **Kalibrasi**: dipakai untuk uji mesin, tidak dihitung penjualan
   - **Rusak/Kedaluwarsa**: wajib isi alasan
4. Stok akhir dihitung otomatis. Kalau minus, laporan tidak bisa dikirim.
5. Isi **setoran omzet** kasir, lalu **Periksa & kirim laporan**.
6. Setelah dikirim, laporan terkunci. Perbaikan hanya bisa dilakukan Owner/Finance lewat **Koreksi** dan tercatat di audit log.

Shift 2 dibuka dengan stok akhir Shift 1.

## Langkah 6: Keuangan (Owner/Finance)

- **Pengeluaran**: catat biaya operasional (listrik, wifi, gaji, sewa) per kategori. Kategori bisa ditambah. **Jangan** membuat kategori "insentif" atau "pajak", karena keduanya dihitung otomatis.
- **Budget**: rencana anggaran per kategori per bulan dan perbandingannya dengan realisasi.
- **Pembelian**: pembelian ke vendor beserta pembayarannya.
- **Laba Rugi → Atur tarif**: ubah tarif insentif (sekarang 5%) dan pajak (sekarang 10%) dari laba kotor. Tarif berlaku untuk **semua bulan**, jadi laba bulan lalu ikut berubah kalau tarif diganti.
- **Laporan** dan **Laba Rugi** punya tombol ekspor ke `.xlsx` atau `.csv`. Pakai `.xlsx` untuk Excel berbahasa Indonesia.
- **Pengaturan & Backup**: **Backup Now** untuk mengunduh cadangan data. Lakukan rutin.

## Rumus yang dipakai

- **HPP** = pemakaian bahan × rata-rata tertimbang harga beli
- **Laba kotor** = omzet − HPP
- **Laba bersih** = laba kotor − biaya operasional − insentif − pajak

## Kalau ada kendala

| Gejala | Penyebab umum |
|---|---|
| Laporan shift tidak bisa dikirim, stok tidak cukup | Stok bar belum ada. Lakukan stock opname dan transfer ke bar |
| "Masuk" ditolak | Transfer ke bar untuk tanggal itu belum dicatat |
| HPP Rp 0 | Belum ada penerimaan barang dengan harga satuan |
| Barista tidak melihat menu keuangan | Memang disengaja, hanya Owner/Finance yang melihat Rupiah |
| Tampilan lama setelah pembaruan | Muat ulang paksa (Ctrl+Shift+R) atau tutup lalu buka lagi tabnya |
