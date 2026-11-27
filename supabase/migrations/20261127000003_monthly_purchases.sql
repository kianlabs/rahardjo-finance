-- ==============================================================================
-- Rahardjo Coffee — Fase 2: Belanja Bulanan (Monthly Purchases)
-- Migration: 20261127000003_monthly_purchases.sql
--
-- Mencatat rencana dan realisasi belanja bulanan per item Master Data.
-- Harga Satuan disimpan per record pembelian agar perubahan harga tidak
-- mengubah histori bulan sebelumnya, dan boleh NULL (mis. untuk Buah).
-- Harga Total & Budget dihitung otomatis (GENERATED ALWAYS AS STORED).
-- Cost dapat diisi langsung atau menimpa angka Budget dengan nilai aktual.
-- Transaction Date boleh di luar bulan periode record (mis. 30/10 pada Nov).
-- Akses ketat ADMIN only (Owner & Finance); BARISTA tidak dapat membaca/menulis.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.monthly_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month DATE NOT NULL CHECK (period_month = date_trunc('month', period_month)::date),
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    qty_product TEXT CHECK (qty_product IS NULL OR char_length(qty_product) <= 100),
    planned_qty NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (planned_qty >= 0),
    unit_price NUMERIC(14,2) CHECK (
        unit_price IS NULL OR (unit_price >= 0 AND unit_price = round(unit_price, 2))
    ),
    total_price NUMERIC(14,2) GENERATED ALWAYS AS (
        CASE
            WHEN unit_price IS NULL THEN NULL
            ELSE round(planned_qty * unit_price, 2)::numeric(14,2)
        END
    ) STORED,
    budget NUMERIC(14,2) GENERATED ALWAYS AS (
        CASE
            WHEN unit_price IS NULL THEN NULL
            ELSE round(planned_qty * unit_price, 2)::numeric(14,2)
        END
    ) STORED,
    cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (cost >= 0 AND cost = round(cost, 2)),
    actual_qty NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (actual_qty >= 0),
    transaction_date DATE,
    vendor TEXT CHECK (vendor IS NULL OR char_length(vendor) <= 120),
    paid_by TEXT CHECK (paid_by IS NULL OR char_length(paid_by) <= 120),
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_monthly_purchases_period
    ON public.monthly_purchases(period_month, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_monthly_purchases_item_period
    ON public.monthly_purchases(item_id, period_month);

DROP TRIGGER IF EXISTS trg_monthly_purchases_touch ON public.monthly_purchases;
CREATE TRIGGER trg_monthly_purchases_touch
BEFORE UPDATE ON public.monthly_purchases
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

-- ------------------------------------------------------------------------------
-- RLS: ADMIN only untuk SELECT, INSERT, UPDATE, DELETE. BARISTA ditolak total.
-- ------------------------------------------------------------------------------
ALTER TABLE public.monthly_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_purchases FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.monthly_purchases FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_purchases TO authenticated;

CREATE POLICY "monthly_purchases_select_admin" ON public.monthly_purchases
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "monthly_purchases_insert_admin" ON public.monthly_purchases
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());

CREATE POLICY "monthly_purchases_update_admin" ON public.monthly_purchases
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND (updated_by IS NULL OR updated_by = auth.uid())
    );

CREATE POLICY "monthly_purchases_delete_admin" ON public.monthly_purchases
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
