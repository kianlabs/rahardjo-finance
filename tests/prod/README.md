# Suite E2E produksi

Berjalan lewat UI dengan akun ADMIN asli. Tanpa service_role. Semua data uji memuat `E2EPROD`
(lihat `support/markers.ts`) dan akun uji berawalan `e2eprod`.

```
PROD_BASE_URL=https://rahardjo-finance.pages.dev PROD_ADMIN_PIN=<pin> [PROD_ADMIN_USER=admin] npm run test:prod
```

- Host selain `rahardjo-finance.pages.dev`, `localhost`, dan `127.0.0.1` ditolak.
- `tests/prod/.auth/` (git-ignored) menyimpan sesi dan PIN acak per run untuk `e2eprodbarista` dan `e2eprodpin`.
- `PROD_REUSE_RUN=1` memakai ulang nama dan PIN run sebelumnya (untuk mengulang satu project: `--project=admin-reports`).
- Urutan project: `admin-master`, `barista-tablet`, `barista-phone`, `admin-reports` (data berantai).
- Trace dan video dimatikan agar PIN tidak terekam.
