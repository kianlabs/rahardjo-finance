-- ==============================================================================
-- Rahardjo Coffee — Insentif Laba Rugi Manual per Bulan (Monthly Incentives)
-- Migration: 20261128000003_monthly_incentives.sql
--
-- Menyimpan nominal insentif manual per periode bulan (YYYY-MM, unik) yang
-- diinput oleh ADMIN pada halaman Laba Rugi.
-- Jika belum diisi untuk suatu bulan, Insentif = 0 (tanpa fallback 5%).
--
-- Catatan arsitektur:
--   Dipisahkan dari tabel expenses karena constraint kategori pada migrasi
--   20261128000002 sengaja menolak kategori kustom 'insentif'.
--
-- Akses ketat ADMIN only (Owner & Finance); BARISTA ditolak total oleh RLS.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.monthly_incentives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month DATE NOT NULL UNIQUE CHECK (period_month = date_trunc('month', period_month)::date),
    amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0 AND amount = round(amount, 2)),
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_monthly_incentives_touch ON public.monthly_incentives;
CREATE TRIGGER trg_monthly_incentives_touch
BEFORE UPDATE ON public.monthly_incentives
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

-- ------------------------------------------------------------------------------
-- RLS: ADMIN only untuk SELECT, INSERT, UPDATE, DELETE. BARISTA ditolak total.
-- ------------------------------------------------------------------------------
ALTER TABLE public.monthly_incentives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_incentives FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.monthly_incentives FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_incentives TO authenticated;

CREATE POLICY "monthly_incentives_select_admin" ON public.monthly_incentives
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "monthly_incentives_insert_admin" ON public.monthly_incentives
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());

CREATE POLICY "monthly_incentives_update_admin" ON public.monthly_incentives
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND (updated_by IS NULL OR updated_by = auth.uid())
    );

CREATE POLICY "monthly_incentives_delete_admin" ON public.monthly_incentives
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
