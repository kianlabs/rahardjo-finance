# Panduan Setup Awal Rahardjo Finance

**Alamat:** https://rahardjo-finance.pages.dev
**Login:** username + PIN 6 digit. Username ditulis tanpa `@staff.rahardjo.app`.

## Struktur Menu Sidebar

- **Operasional (ADMIN & BARISTA):** Beranda, Laporan Shift, Laporan Harian, Gudang, Rekap Bulanan, Master Data.
- **Keuangan (hanya ADMIN):** Rekapan Keuangan, Pendapatan, Pengeluaran, HPP & Pemakaian, Laba Rugi, Belanja Bulanan, Pembelian, Budget.
- **Sistem (hanya ADMIN):** Pengaturan & Backup, Laporan, Pengguna.

> Barista yang membuka URL menu Keuangan/Sistem secara langsung akan melihat layar **Akses dibatasi** tanpa angka Rupiah.

## Sebelum mulai (hanya Owner/Finance)

1. Login sebagai `admin`, lalu buka menu pengguna di pojok kiri bawah dan pilih **Ubah PIN**. Ganti PIN awal dengan PIN yang hanya Anda yang tahu.
2. Buka **Pengguna → Tambah akun** untuk membuat akun barista, satu akun per orang. Isi nama lengkap, username, peran **Barista**, dan PIN awal. Berikan PIN secara langsung, jangan lewat chat. Akun uji bisa dinonaktifkan kalau tidak dipakai.

> Urutan di bawah penting. Setiap langkah bergantung pada langkah sebelumnya.

## Langkah 1: Isi data barang (Master Data)

Buka **Master Data**. Satuan dasar (gr, ml, pcs, dan lain-lain) sudah tersedia.

1. Tab **Kategori**: tambah kategori, misalnya Biji Kopi, Dairy, Sirup, Kemasan.
2. Tab **Vendor**: tambah pemasok.
3. Tab **Item**: tambah tiap bahan lewat **Tambah item**. Isi:
   - **Kode** dan **Nama**
   - **Kategori** dan **Satuan dasar** (biji kopi gr, susu ml, gelas pcs)
   - **Stok minimum**: batas peringatan stok menipis
   - **Batas pemakaian / bulan** (opsional): batas pemakaian bulanan item itu
4. Alternatif untuk banyak item: **Unduh template**, isi di Excel (sheet Kategori, Vendor, Item), lalu **Impor dari Excel**. Impor hanya menambah data; item yang sudah ada tidak ditimpa.

Kalau barang dibeli dalam satuan lain (misalnya karung 25 kg padahal satuan dasar gr), isi di tab **Konversi**.

## Langkah 2: Catat barang masuk & Stok Gudang (Gudang)

Buka menu **Gudang** (judul halaman **Stok Gudang**). Ada tiga tab:

1. **Penerimaan barang** (Owner/Finance): wajib untuk menghitung HPP rata-rata tertimbang.
   - Klik **Catat penerimaan**, pilih vendor, lalu isi item, jumlah, satuan, dan **harga satuan** (wajib).
   - **Simpan draf**, periksa, lalu **Posting**. Setelah diposting, dokumen terkunci.
2. **Stock opname** (Owner/Finance): dilakukan **sekali** sebelum hari pertama operasional untuk menetapkan saldo awal fisik (Gudang Utama & Meja Bar).
   - Klik **Catat stok opname**, pilih lokasi, isi tanggal dan alasan, masukkan hasil hitung fisik tiap item, **Simpan draf**, lalu **Posting**.
3. **Stok Gudang**: ledger stok gudang bulanan.
   - **Stok Akhir = Stok Awal + Barang Masuk − Barang Keluar**.
   - **Barang Masuk** ditarik otomatis dari realisasi **Belanja Bulanan** (pengecualian: item *Buah* & *Es Batu* langsung ke Bar dan tidak masuk Gudang).
   - **Barang Keluar** bisa diisi manual atau disinkronkan dari total *Terjual (Sold)* **Laporan Harian** lewat tombol **Sinkronkan Barang Keluar**.
   - Status otomatis **Perlu Restock** jika Stok Akhir ≤ 2. Mendukung ekspor/impor Excel untuk ADMIN.

## Langkah 3: Laporan shift (Barista, tiap shift)

1. Buka **Laporan Shift**. Pilih tanggal dan **Shift 1** atau **Shift 2**.
2. Tekan **Mulai buat draf shift**. **Stok awal terisi otomatis** dan tidak bisa diubah.
3. Isi per bahan:
   - **Masuk 1/2**: bahan tambahan yang masuk ke bar pada shift tersebut
   - **Terjual**: dipakai untuk penjualan
   - **Kalibrasi**: dipakai untuk uji mesin, tidak dihitung penjualan
   - **Rusak/Kedaluwarsa**: wajib isi alasan
4. Stok akhir dihitung otomatis. Kalau minus, laporan tidak bisa dikirim.
5. Isi **setoran omzet** kasir, lalu **Periksa & kirim laporan**.
6. Setelah dikirim, laporan terkunci. Perbaikan hanya bisa dilakukan Owner/Finance lewat **Koreksi** dan tercatat di audit log.

Shift 2 dibuka dengan stok akhir Shift 1.

## Langkah 4: Keuangan (Owner/Finance)

- **Rekapan Keuangan** *(sumber tunggal input harian)*: catat harian **Omzet Moka**, **Tax**, **GoFood**, **Shopee Food**, **Pengeluaran Harian** (Operasional, Listrik/Air, My Republik/Wifi, Pajak, Iuran, Gaji, Sewa Tempat), dan **Saldo Uang Cash** fisik. Rekap bulanan, Nett Income, Total Pengeluaran, Laba, Cash Balancing, Selisih Cash, dan Presentase Profit dihitung otomatis.
- **Pendapatan** *(otomatis / read-only)*: menampilkan rekap pendapatan bulanan yang diturunkan otomatis dari **Rekapan Keuangan**. Mendukung ekspor Excel.
- **Pengeluaran** *(otomatis / read-only)*: menampilkan rincian pengeluaran bulanan yang diturunkan otomatis dari **Rekapan Keuangan** (kategori dengan total Rp 0 tidak dibuatkan baris). Input manual dinonaktifkan agar semua laporan selalu sinkron; pengelolaan aktif/nonaktif kategori tetap tersedia di halaman ini.
- **Belanja Bulanan**: catat rencana pembelian, realisasi, budget, dan cost aktual per item per bulan. Realisasi item gudang otomatis menjadi **Barang Masuk** di **Stok Gudang**. Mendukung unduh template, impor, dan ekspor Excel.
- **Pembelian**: catatan pesanan ke vendor beserta pembayarannya (bukan HPP dan tidak menambah stok gudang).
- **Budget**: rencana anggaran per kategori per bulan dan perbandingannya dengan realisasi pengeluaran.
- **HPP & Pemakaian**: analisis konsumsi bahan baku dan perhitungan HPP rata-rata tertimbang.
- **Laba Rugi**:
  - Mendukung mode **HPP aktual** dan simulasi **Skenario 40%**.
  - **Insentif (manual):** klik **Atur insentif** untuk mengisi nominal insentif manual khusus **bulan yang sedang dipilih** (jika kosong atau 0, dihitung Rp 0; tidak mengubah bulan lain).
  - **Pajak:** diambil otomatis dari input **Rekapan Keuangan** bulan tersebut (tidak lagi memakai persentase tarif global).
  - Mendukung ekspor Excel (`.xlsx`) dan laporan `.xlsx`/`.csv`.
- **Laporan**: arsip dan ekspor laporan berkala ke `.xlsx` atau `.csv`.
- **Pengaturan & Backup**: lihat audit log dan gunakan tombol **Cadangkan data sekarang** secara rutin.

## Rumus yang dipakai

- **Nett Income (Rekapan Keuangan)** = Omzet Moka − Tax + GoFood + Shopee Food
- **Laba Rekapan / Cash Balancing** = Nett Income − Total Pengeluaran Harian
- **HPP Aktual** = pemakaian bahan × rata-rata tertimbang harga beli (dari Penerimaan Barang)
- **Laba Kotor** = Pendapatan kotor (Nett Income) − HPP
- **Laba Bersih** = Laba Kotor − Biaya Operasional − Insentif (manual per bulan) − Pajak (dari Rekapan Keuangan)

## Kalau ada kendala

| Gejala | Penyebab umum |
|---|---|
| Laporan shift tidak bisa dikirim, stok tidak cukup | Stok awal bar belum ada. Lakukan stock opname awal |
| HPP Rp 0 | Belum ada penerimaan barang dengan harga satuan |
| Pengeluaran atau Pendapatan bulan ini kosong | Belum ada input harian di **Rekapan Keuangan** untuk bulan tersebut |
| Insentif bulan ini Rp 0 | Insentif bersifat manual per bulan; isi melalui **Laba Rugi → Atur insentif** |
| Barista melihat "Akses dibatasi" | Memang disengaja; modul Keuangan & Sistem hanya untuk Owner/Finance |
| Tampilan lama setelah pembaruan | Muat ulang paksa (Ctrl+Shift+R) atau tutup lalu buka lagi tabnya |
