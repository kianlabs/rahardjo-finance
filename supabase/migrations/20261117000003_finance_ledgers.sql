-- ==============================================================================
-- Rahardjo Coffee — P1 finance ledgers
-- Migration: 20261117000003_finance_ledgers.sql
--
-- Anggaran adalah rencana, bukan pengeluaran.
-- Pembelian tidak menerima stok dan tidak menulis inventory_movements.
-- HPP aktual hanya dari goods_receipt_lines.unit_cost_base pada penerimaan POSTED.
-- Kategori pengeluaran tidak di-seed.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Kategori pengeluaran (master ADMIN, mulai kosong)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE CHECK (char_length(btrim(name)) > 0 AND char_length(name) <= 80),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- 2. Pengeluaran lain
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
    expense_date DATE NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0 AND amount = round(amount, 2)),
    payment_reference TEXT CHECK (payment_reference IS NULL OR char_length(payment_reference) <= 100),
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_category_date ON public.expenses(category_id, expense_date);

-- ------------------------------------------------------------------------------
-- 3. Anggaran (rencana per bulan dan kategori)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.budget_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month DATE NOT NULL UNIQUE CHECK (period_month = date_trunc('month', period_month)::date),
    name TEXT NOT NULL CHECK (char_length(btrim(name)) > 0 AND char_length(name) <= 80),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.budget_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_id UUID NOT NULL REFERENCES public.budget_periods(id) ON DELETE RESTRICT,
    category_id UUID NOT NULL REFERENCES public.expense_categories(id) ON DELETE RESTRICT,
    planned_amount NUMERIC(14,2) NOT NULL CHECK (planned_amount >= 0 AND planned_amount = round(planned_amount, 2)),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_budget_line_period_category UNIQUE (period_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_budget_lines_period ON public.budget_lines(period_id);

-- ------------------------------------------------------------------------------
-- 4. Pembelian dan pembayaran. Tidak ada trigger ke inventory_movements.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    purchased_on DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'ORDERED', 'CLOSED')),
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.purchase_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE RESTRICT,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0 AND unit_price = round(unit_price, 2)),
    line_total NUMERIC(14,2) GENERATED ALWAYS AS (round(quantity * unit_price, 2)::numeric(14,2)) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_purchase_lines_purchase ON public.purchase_lines(purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchases_vendor ON public.purchases(vendor_id);

CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE RESTRICT,
    paid_on DATE NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount > 0 AND amount = round(amount, 2)),
    reference TEXT CHECK (reference IS NULL OR char_length(reference) <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_purchase ON public.payments(purchase_id);

-- ------------------------------------------------------------------------------
-- 5. Tarif insentif dan pajak (BR-011, BR-012). Hanya dua kunci ini.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.application_settings (
    key TEXT PRIMARY KEY CHECK (key IN ('incentive_rate', 'tax_rate')),
    numeric_value NUMERIC(10,6) NOT NULL CHECK (numeric_value >= 0 AND numeric_value <= 1),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.application_settings (key, numeric_value)
VALUES ('incentive_rate', 0.05), ('tax_rate', 0.10)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.finance_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_expense_categories_touch ON public.expense_categories;
CREATE TRIGGER trg_expense_categories_touch
BEFORE UPDATE ON public.expense_categories
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

DROP TRIGGER IF EXISTS trg_budget_lines_touch ON public.budget_lines;
CREATE TRIGGER trg_budget_lines_touch
BEFORE UPDATE ON public.budget_lines
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

DROP TRIGGER IF EXISTS trg_purchases_touch ON public.purchases;
CREATE TRIGGER trg_purchases_touch
BEFORE UPDATE ON public.purchases
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

DROP TRIGGER IF EXISTS trg_application_settings_touch ON public.application_settings;
CREATE TRIGGER trg_application_settings_touch
BEFORE UPDATE ON public.application_settings
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

-- ------------------------------------------------------------------------------
-- 6. RLS: ADMIN select/insert/update. Tidak ada DELETE. BARISTA tidak membaca.
-- ------------------------------------------------------------------------------
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.expense_categories FORCE ROW LEVEL SECURITY;
ALTER TABLE public.expenses FORCE ROW LEVEL SECURITY;
ALTER TABLE public.budget_periods FORCE ROW LEVEL SECURITY;
ALTER TABLE public.budget_lines FORCE ROW LEVEL SECURITY;
ALTER TABLE public.purchases FORCE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_lines FORCE ROW LEVEL SECURITY;
ALTER TABLE public.payments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.application_settings FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.expense_categories FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.expenses FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.budget_periods FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.budget_lines FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.purchases FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.purchase_lines FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.payments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.application_settings FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.expense_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.budget_periods TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.budget_lines TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.purchases TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.purchase_lines TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;
GRANT SELECT, UPDATE ON public.application_settings TO authenticated;

CREATE POLICY "expense_categories_select_admin" ON public.expense_categories
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "expense_categories_insert_admin" ON public.expense_categories
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "expense_categories_update_admin" ON public.expense_categories
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "expenses_select_admin" ON public.expenses
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "expenses_insert_admin" ON public.expenses
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());
CREATE POLICY "expenses_update_admin" ON public.expenses
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "budget_periods_select_admin" ON public.budget_periods
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "budget_periods_insert_admin" ON public.budget_periods
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "budget_periods_update_admin" ON public.budget_periods
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "budget_lines_select_admin" ON public.budget_lines
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "budget_lines_insert_admin" ON public.budget_lines
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "budget_lines_update_admin" ON public.budget_lines
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "purchases_select_admin" ON public.purchases
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "purchases_insert_admin" ON public.purchases
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());
CREATE POLICY "purchases_update_admin" ON public.purchases
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "purchase_lines_select_admin" ON public.purchase_lines
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "purchase_lines_insert_admin" ON public.purchase_lines
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "purchase_lines_update_admin" ON public.purchase_lines
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "payments_select_admin" ON public.payments
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "payments_insert_admin" ON public.payments
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "payments_update_admin" ON public.payments
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "application_settings_select_admin" ON public.application_settings
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "application_settings_update_admin" ON public.application_settings
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (public.get_current_user_role() = 'ADMIN');

-- ------------------------------------------------------------------------------
-- 7. HPP bulan berjalan. ADMIN only. Tidak memakai items.default_unit_cost.
-- scenario_40 = jumlah shift_revenues pada bulan yang sama * 0.4 (pembanding).
-- recorded_revenue ikut dikembalikan agar klien tidak mengira daftar kosong = nol.
-- Baris item_id NULL hanya pembawa omzet ketika tidak ada konsumsi.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_hpp_month(p_month DATE)
RETURNS TABLE (
    item_id UUID,
    item_name TEXT,
    consumed_base_qty NUMERIC,
    weighted_average_cost NUMERIC,
    actual_hpp NUMERIC,
    scenario_40 NUMERIC,
    recorded_revenue NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
    v_start DATE;
    v_end DATE;
    v_revenue NUMERIC;
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak membaca HPP.' USING ERRCODE = '42501';
    END IF;
    IF p_month IS NULL THEN
        RAISE EXCEPTION 'Bulan HPP wajib diisi.' USING ERRCODE = '22023';
    END IF;

    v_start := date_trunc('month', p_month)::date;
    v_end := (v_start + INTERVAL '1 month')::date;

    SELECT COALESCE(SUM(sr.amount), 0) INTO v_revenue
    FROM public.shift_revenues sr
    JOIN public.shift_reports r ON r.id = sr.shift_report_id
    WHERE r.report_date >= v_start AND r.report_date < v_end;

    RETURN QUERY
    WITH consumed AS (
        SELECT l.item_id, SUM(l.base_quantity) AS qty
        FROM public.inventory_movement_lines l
        JOIN public.inventory_movements m ON m.id = l.movement_id
        WHERE m.movement_type IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED')
          AND (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date >= v_start
          AND (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date < v_end
        GROUP BY l.item_id
    ),
    costs AS (
        SELECT gl.item_id,
               SUM(gl.unit_cost_base * gl.base_quantity) / NULLIF(SUM(gl.base_quantity), 0) AS wac
        FROM public.goods_receipt_lines gl
        JOIN public.goods_receipts gr ON gr.id = gl.receipt_id
        WHERE gr.status = 'POSTED'
          AND gr.received_date < v_end
        GROUP BY gl.item_id
    ),
    rows AS (
        SELECT
            c.item_id,
            i.name AS item_name,
            c.qty AS consumed_base_qty,
            costs.wac AS weighted_average_cost,
            CASE WHEN costs.wac IS NULL THEN NULL ELSE c.qty * costs.wac END AS actual_hpp,
            (v_revenue * 0.4) AS scenario_40,
            v_revenue AS recorded_revenue
        FROM consumed c
        JOIN public.items i ON i.id = c.item_id
        LEFT JOIN costs ON costs.item_id = c.item_id
        UNION ALL
        SELECT
            NULL::uuid,
            NULL::text,
            NULL::numeric,
            NULL::numeric,
            NULL::numeric,
            v_revenue * 0.4,
            v_revenue
        WHERE NOT EXISTS (SELECT 1 FROM consumed)
    )
    SELECT
        rows.item_id,
        rows.item_name,
        rows.consumed_base_qty,
        rows.weighted_average_cost,
        rows.actual_hpp,
        rows.scenario_40,
        rows.recorded_revenue
    FROM rows
    ORDER BY rows.item_name NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_hpp_month(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_hpp_month(DATE) TO authenticated;
