-- ==============================================================================
-- Rahardjo Coffee — Fase 7: Rekapan Keuangan (Pengganti Sheets Rekapan Bulanan)
-- Migration: 20261128000001_daily_financial_recaps.sql
--
-- Mencatat input harian per tanggal (UNIQUE) untuk Rekapan Keuangan:
--   - Pendapatan: Omzet Moka, Tax, GoFood, Shopee Food
--     Nett Income = Omzet Moka - Tax + GoFood + Shopee Food (rumus Desember)
--   - Pengeluaran harian (termasuk Operasional):
--     Listrik/Air, Wifi, Operasional, Iuran, Gaji, Pajak
--     Total Pengeluaran = jumlah semua 6 kategori pengeluaran
--   - Cash fisik: Saldo Uang Cash (input manual, bukan rumus)
--
-- Rekap bulanan (Laba, Cash Balancing, Selisih Cash Balancing, Presentase Profit)
-- dihitung otomatis dari agregasi input harian per bulan (YYYY-MM).
--
-- Catatan arsitektur:
--   Tabel ini dipisahkan dari monthly_revenues (Fase 1) dan expenses (Fase 5) agar
--   tidak mengubah logika hitung Fase 1-6:
--   1. monthly_revenues bersifat bulanan dan menghitung Nett = Omzet + Tax + GoFood + Shopee Food,
--      sedangkan Rekapan Keuangan bersifat harian dengan rumus Desember (Omzet - Tax + GoFood + Shopee Food).
--   2. expense_categories (Fase 5) menolak kategori Pajak (BR-022) karena Laba Rugi menghitung
--      Pajak otomatis 10% dari Laba Kotor, sedangkan Rekapan Keuangan mencatat Pajak & Operasional harian
--      serta membutuhkan edit/hapus harian oleh ADMIN.
--
-- Akses ketat ADMIN only (Owner & Finance); BARISTA ditolak total oleh RLS.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.daily_financial_recaps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entry_date DATE NOT NULL UNIQUE,
    omzet_moka NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (omzet_moka >= 0 AND omzet_moka = round(omzet_moka, 2)),
    tax NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax >= 0 AND tax = round(tax, 2)),
    gofood NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (gofood >= 0 AND gofood = round(gofood, 2)),
    shopee_food NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (shopee_food >= 0 AND shopee_food = round(shopee_food, 2)),
    nett_income NUMERIC(14,2) GENERATED ALWAYS AS (
        round(omzet_moka - tax + gofood + shopee_food, 2)::numeric(14,2)
    ) STORED,
    saldo_cash NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saldo_cash >= 0 AND saldo_cash = round(saldo_cash, 2)),
    expense_listrik_air NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expense_listrik_air >= 0 AND expense_listrik_air = round(expense_listrik_air, 2)),
    expense_wifi NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expense_wifi >= 0 AND expense_wifi = round(expense_wifi, 2)),
    expense_operasional NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expense_operasional >= 0 AND expense_operasional = round(expense_operasional, 2)),
    expense_iuran NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expense_iuran >= 0 AND expense_iuran = round(expense_iuran, 2)),
    expense_gaji NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expense_gaji >= 0 AND expense_gaji = round(expense_gaji, 2)),
    expense_pajak NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (expense_pajak >= 0 AND expense_pajak = round(expense_pajak, 2)),
    total_pengeluaran NUMERIC(14,2) GENERATED ALWAYS AS (
        round(
            expense_listrik_air
            + expense_wifi
            + expense_operasional
            + expense_iuran
            + expense_gaji
            + expense_pajak,
            2
        )::numeric(14,2)
    ) STORED,
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_financial_recaps_entry_date
    ON public.daily_financial_recaps (entry_date DESC);

DROP TRIGGER IF EXISTS trg_daily_financial_recaps_touch ON public.daily_financial_recaps;
CREATE TRIGGER trg_daily_financial_recaps_touch
BEFORE UPDATE ON public.daily_financial_recaps
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

-- ------------------------------------------------------------------------------
-- RLS: ADMIN only untuk SELECT, INSERT, UPDATE, DELETE. BARISTA ditolak total.
-- ------------------------------------------------------------------------------
ALTER TABLE public.daily_financial_recaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_financial_recaps FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.daily_financial_recaps FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_financial_recaps TO authenticated;

CREATE POLICY "daily_financial_recaps_select_admin" ON public.daily_financial_recaps
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "daily_financial_recaps_insert_admin" ON public.daily_financial_recaps
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());

CREATE POLICY "daily_financial_recaps_update_admin" ON public.daily_financial_recaps
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND (updated_by IS NULL OR updated_by = auth.uid())
    );

CREATE POLICY "daily_financial_recaps_delete_admin" ON public.daily_financial_recaps
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
