-- ==============================================================================
-- Rahardjo Coffee — Pajak / PPh Manual per Bulan bersama Insentif
-- Migration: 20261129000001_monthly_tax_override.sql
--
-- Menambahkan kolom opsional `tax_amount` pada `public.monthly_incentives` agar
-- ADMIN dapat menginput nominal Insentif dan Pajak/PPh bulanan bersamaan di
-- halaman Laba Rugi & HPP.
--
-- Semantik:
--   - tax_amount IS NULL     -> Laba Rugi memakai total Pajak dari Rekapan Keuangan.
--   - tax_amount IS NOT NULL -> Laba Rugi memakai nominal manual ini (tanpa double-count).
-- ==============================================================================

ALTER TABLE public.monthly_incentives
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(14,2) DEFAULT NULL
    CHECK (tax_amount IS NULL OR (tax_amount >= 0 AND tax_amount = round(tax_amount, 2)));
