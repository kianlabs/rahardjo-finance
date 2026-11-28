# Rahardjo Finance

Aplikasi manajemen operasional, stok gudang, HPP, dan keuangan untuk **Rahardjo Coffee**. Mendukung pemisahan peran **Owner/Finance (`ADMIN`)** dan **Barista (`BARISTA`)** yang ditegakkan hingga level database melalui Row Level Security (RLS).

## Fitur Utama

- **Operasional:** Beranda, Laporan Shift (barista/tablet), Laporan Harian, Stok Gudang (ledger bulanan, penerimaan barang, stock opname), Rekap Bulanan, dan Master Data.
- **Keuangan (ADMIN):** Rekapan Keuangan (sumber tunggal input harian Pendapatan & Pengeluaran), Pendapatan Bulanan (otomatis/read-only), Pengeluaran (otomatis/read-only + manajemen kategori), HPP & Pemakaian, Laba Rugi (HPP aktual & skenario 40%, insentif manual bulanan, pajak dari Rekapan), Belanja Bulanan, Pembelian, dan Budget.
- **Sistem (ADMIN):** Pengaturan & Backup (audit log, backup/restore JSON), Laporan (ekspor `.xlsx`/`.csv`), dan Pengguna & Akses (manajemen akun staf & PIN via Edge Function `admin-accounts`).

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Radix UI, TanStack Query & Table, Recharts, Zod.
- **Backend:** Supabase (PostgreSQL, Auth, RLS, RPC, Edge Function `admin-accounts`).
- **Hosting:** Cloudflare Pages (`public/_redirects`, `public/_headers`).
- **Testing:** Vitest (unit), Playwright (E2E & prod), SQL test suite di Docker Postgres.

## Setup Lokal

1. Pastikan Node.js 22+ dan npm terpasang.
2. Instal dependensi:
   ```bash
   npm ci
   ```
3. Salin/buat file `.env.local` di root repo dengan kredensial proyek Supabase Anda:
   ```env
   VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   ```
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

## Perintah Pengujian & Kualitas

```bash
npm run lint                                    # ESLint
npx tsc -b                                      # Typecheck aplikasi
npx tsc -p tests/prod/tsconfig.json --noEmit    # Typecheck suite tes produksi
npm test                                        # Unit test (Vitest)
npm run build                                   # Build produksi (dist/)
bash supabase/tests/run-local.sh                # Uji migrasi & RLS di Docker Postgres lokal
npm run test:e2e                                # E2E Playwright (butuh Supabase lokal)
npm run test:prod                               # Tes smoke/regresi produksi (Playwright)
```

## Migrasi, Deploy & Panduan

- **Deploy, Migrasi, Secret & Disaster Recovery:** lihat [docs/DEPLOY.md](docs/DEPLOY.md)
- **Panduan Setup & Operasional Klien:** lihat [docs/PANDUAN-SETUP-CLIENT.md](docs/PANDUAN-SETUP-CLIENT.md)
