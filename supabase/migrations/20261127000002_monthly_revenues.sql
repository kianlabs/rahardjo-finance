-- ==============================================================================
-- Rahardjo Coffee — Fase 1: Pendapatan Bulanan (Monthly Revenues)
-- Migration: 20261127000002_monthly_revenues.sql
--
-- Mencatat pendapatan bulanan per periode (YYYY-MM, unik) dari 4 sumber:
-- Omzet Moka, Tax, GoFood, dan Shopee Food.
-- Nett Income dihitung otomatis sebagai GENERATED ALWAYS AS STORED.
-- Akses ketat ADMIN only (Owner & Finance); BARISTA tidak dapat membaca/menulis.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.monthly_revenues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month DATE NOT NULL UNIQUE CHECK (period_month = date_trunc('month', period_month)::date),
    omzet_moka NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (omzet_moka >= 0 AND omzet_moka = round(omzet_moka, 2)),
    tax NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax >= 0 AND tax = round(tax, 2)),
    gofood NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (gofood >= 0 AND gofood = round(gofood, 2)),
    shopee_food NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (shopee_food >= 0 AND shopee_food = round(shopee_food, 2)),
    nett_income NUMERIC(14,2) GENERATED ALWAYS AS (
        round(omzet_moka + tax + gofood + shopee_food, 2)::numeric(14,2)
    ) STORED,
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_monthly_revenues_touch ON public.monthly_revenues;
CREATE TRIGGER trg_monthly_revenues_touch
BEFORE UPDATE ON public.monthly_revenues
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

-- ------------------------------------------------------------------------------
-- RLS: ADMIN only untuk SELECT, INSERT, UPDATE, DELETE. BARISTA ditolak total.
-- ------------------------------------------------------------------------------
ALTER TABLE public.monthly_revenues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_revenues FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.monthly_revenues FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_revenues TO authenticated;

CREATE POLICY "monthly_revenues_select_admin" ON public.monthly_revenues
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "monthly_revenues_insert_admin" ON public.monthly_revenues
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());

CREATE POLICY "monthly_revenues_update_admin" ON public.monthly_revenues
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND (updated_by IS NULL OR updated_by = auth.uid())
    );

CREATE POLICY "monthly_revenues_delete_admin" ON public.monthly_revenues
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
