# Deploy Rahardjo Finance

Frontend: Cloudflare Pages (static). Backend: Supabase (Postgres, Auth, RLS, Edge Function `admin-accounts`).
Semua perintah dijalankan dari root repo. Kredensial tidak pernah ditulis ke repo.

## 0. Sekali saja: login CLI (interaktif, di terminal Anda)

```bash
npx supabase@3.2.0 login          # buka browser, simpan token di keychain
npx wrangler@4 login              # login Cloudflare
npx supabase@3.2.0 link --project-ref <PROJECT_REF>   # ref dari URL proyek Supabase
```

## 1. Database remote (migrasi)

1. **Backup dulu** lewat dashboard Supabase (Database → Backups) atau, jika aplikasi sudah dipakai, tombol Backup Now di Pengaturan.
2. Lihat migrasi yang belum diterapkan, lalu terapkan:

```bash
npx supabase@3.2.0 migration list      # kolom Remote kosong = belum diterapkan
npx supabase@3.2.0 db push             # menampilkan daftar dan meminta konfirmasi
```

3. Uji RLS dan aturan bisnis di database sekali pakai (bukan remote): `bash supabase/tests/run-local.sh`.
   Catatan: tes `04` C5b gagal juga di `main` sebelum perubahan ini (kode error trigger berbeda dari yang diharapkan tes); itu masalah tes, bukan regresi.

## 2. Edge Function `admin-accounts`

```bash
npx supabase@3.2.0 secrets set ALLOWED_ORIGINS=https://rahardjo-finance.pages.dev
npx supabase@3.2.0 functions deploy admin-accounts
```

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` disediakan otomatis oleh Supabase; jangan disalin ke frontend.
- `ALLOWED_ORIGINS` membatasi origin CORS yang diizinkan memanggil `admin-accounts` (pisahkan dengan koma bila ada lebih dari satu domain, mis. domain kustom). Wajib disetel sebelum go-live agar endpoint tidak menerima request lintas origin sembarangan.

## 3. Pengaturan Auth di dashboard Supabase

- Authentication → Providers → Email: **matikan "Allow new users to sign up"** (akun dibuat lewat halaman Pengguna).
- Authentication → Settings: aktifkan **Secure password change** (`secure_password_change`).
- Authentication → Rate Limits: pastikan batas percobaan login aktif (PIN hanya 6 digit).
- Akun ADMIN pertama: buat user di Authentication → Users dengan email `<username>@staff.rahardjo.app` dan PIN kuat, lalu jalankan di SQL Editor:
  `select public.bootstrap_initial_admin('<username>@staff.rahardjo.app');`
- Ganti semua PIN default. Jangan pernah memakai PIN seperti `123456`.

## 4. Frontend ke Cloudflare Pages

Buat proyek sekali saja, lalu deploy hasil build:

```bash
npx wrangler@4 pages project create rahardjo-finance --production-branch main
VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co VITE_SUPABASE_ANON_KEY=<anon-key> npm run build
npx wrangler@4 pages deploy dist --project-name rahardjo-finance --branch main
```

- Nilai `VITE_*` dibaca saat build. Anon key aman untuk frontend; **service role key jangan pernah**.
- `public/_redirects` mengarahkan semua URL ke `index.html` (URL per modul seperti `/gudang`).
- `public/_headers` memasang CSP, HSTS, X-Frame-Options, nosniff, dan Referrer-Policy.
- Alternatif: hubungkan repo GitHub di dashboard Cloudflare Pages (build command `npm run build`, output `dist`, isi kedua variabel `VITE_*` di Settings → Environment variables).

## 5. Setelah deploy

- Buka URL produksi, login ADMIN, cek Beranda, Gudang, Laba Rugi.
- Halaman Pengguna: buat akun barista, login dari tablet, kirim satu laporan shift.
- Stok awal: lakukan stock opname fisik sekali sebelum go-live (BR-006).
- Jalankan Backup Now dan simpan filenya di penyimpanan milik klien.

## 6. Backup & Disaster Recovery (DR)

### Jadwal Backup
- **Harian (otomatis):** aktifkan/pantau Supabase Automated Backups di dashboard Supabase (`Database → Backups`).
- **Mingguan & sebelum perubahan besar (manual):** login sebagai ADMIN, buka **Pengaturan & Backup → Backup → Cadangkan data sekarang**, lalu simpan file `.json` di penyimpanan eksternal milik klien (mis. Google Drive / penyimpanan terenkripsi) dengan penamaan bertanggal.

### Prosedur Restore dari Backup JSON
1. Buka **Pengaturan & Backup → tab Backup**.
2. Unggah file `.json` cadangan, centang kotak konfirmasi penggantian data, lalu klik **Pulihkan data sekarang** dan konfirmasi di dialog peringatan.
3. Setelah selesai, verifikasi data di **Master Data**, **Rekapan Keuangan**, **Stok Gudang**, dan **Laba Rugi**.
4. **Catatan penting `auth.users`:** cadangan JSON hanya mencadangkan tabel bisnis pada skema `public.*` dan **tidak** mencadangkan tabel autentikasi `auth.users`. Jika memulihkan ke proyek Supabase baru:
   - Buat ulang akun ADMIN pertama di `Authentication → Users` (`<username>@staff.rahardjo.app`), lalu jalankan `select public.bootstrap_initial_admin('<username>@staff.rahardjo.app');`.
   - Buat ulang akun staf lain melalui halaman **Pengguna** agar profil dan kredensial `auth.users` kembali sinkron.

### Checklist Rollback Migrasi
Supabase CLI tidak melakukan *auto-rollback* saat migrasi gagal atau menimbulkan regresi di produksi. Ikuti urutan ini:
1. Selalu uji migrasi di Postgres lokal terlebih dahulu: `bash supabase/tests/run-local.sh`.
2. Pastikan backup terbaru (Supabase Backup + JSON Backup Now) sudah tersimpan sebelum menjalankan `npx supabase@3.2.0 db push`.
3. Jika migrasi perlu dibatalkan, tulis dan terapkan migrasi kompensasi (*forward-fix* / *down-migration* eksplisit) daripada mengedit file migrasi yang sudah diterapkan.
4. Untuk insiden kritis pada data, lakukan Point-in-Time Recovery (PITR) / Restore Backup dari dashboard Supabase, lalu verifikasi ulang kebijakan RLS dan hasil perhitungan Laba Rugi.

## Catatan operasional

- Proyek Supabase gratis bisa dijeda setelah tidak aktif beberapa waktu; cek kebijakan terbaru dan aktifkan pemberitahuan.
- Reset PIN oleh ADMIN tidak memutus sesi yang sedang aktif; sesi berakhir saat token kedaluwarsa (default 1 jam). Nonaktifkan akun untuk memblokir login baru.
