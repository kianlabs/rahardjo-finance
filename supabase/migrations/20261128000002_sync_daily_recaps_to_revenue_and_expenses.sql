-- ==============================================================================
-- Rahardjo Coffee — Single Source of Truth: Rekapan Keuangan -> Revenue & Expenses
-- Migration: 20261128000002_sync_daily_recaps_to_revenue_and_expenses.sql
--
-- Tujuan:
--   1. daily_financial_recaps (Rekapan Keuangan) menjadi SATU sumber kebenaran
--      untuk input harian pendapatan + pengeluaran.
--   2. monthly_revenues dan expenses (Pengeluaran Tidak Langsung) diturunkan
--      otomatis via trigger DB pada INSERT/UPDATE/DELETE daily_financial_recaps.
--   3. Memperbaiki rumus generated nett_income di monthly_revenues agar sama
--      dengan sheet & daily_financial_recaps:
--        Nett Income = Omzet Moka - Tax + GoFood + Shopee Food
--   4. Mempertahankan CHECK (expenses.amount > 0): kategori dengan total 0
--      pada suatu bulan TIDAK dibuatkan baris di expenses.
--   5. Menonaktifkan tulis manual langsung dari role authenticated pada
--      monthly_revenues dan expenses (read-only; hanya trigger SECURITY DEFINER
--      yang menyinkronkan keduanya).
--   6. Backfill seluruh bulan yang sudah ada (termasuk 2026-11).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tambah kolom expense_sewa (Sewa Tempat) pada daily_financial_recaps
--    dan perbarui generated column total_pengeluaran agar mencakup 7 kategori.
-- ------------------------------------------------------------------------------
ALTER TABLE public.daily_financial_recaps
    ADD COLUMN IF NOT EXISTS expense_sewa NUMERIC(14,2) NOT NULL DEFAULT 0
    CHECK (expense_sewa >= 0 AND expense_sewa = round(expense_sewa, 2));

ALTER TABLE public.daily_financial_recaps
    DROP COLUMN IF EXISTS total_pengeluaran;

ALTER TABLE public.daily_financial_recaps
    ADD COLUMN total_pengeluaran NUMERIC(14,2) GENERATED ALWAYS AS (
        round(
            expense_listrik_air
            + expense_wifi
            + expense_operasional
            + expense_iuran
            + expense_gaji
            + expense_pajak
            + expense_sewa,
            2
        )::numeric(14,2)
    ) STORED;

-- ------------------------------------------------------------------------------
-- 2. Perbaiki rumus generated column nett_income pada monthly_revenues
--    Dari: omzet_moka + tax + gofood + shopee_food
--    Ke:   omzet_moka - tax + gofood + shopee_food
-- ------------------------------------------------------------------------------
ALTER TABLE public.monthly_revenues
    DROP COLUMN IF EXISTS nett_income;

ALTER TABLE public.monthly_revenues
    ADD COLUMN nett_income NUMERIC(14,2) GENERATED ALWAYS AS (
        round(omzet_moka - tax + gofood + shopee_food, 2)::numeric(14,2)
    ) STORED;

-- ------------------------------------------------------------------------------
-- 3. Pastikan seluruh 7 kategori pengeluaran dari daily_financial_recaps
--    tersedia di expense_categories.
--    Tetap tolak pembuatan kategori kustom 'insentif' atau variasi 'pajak',
--    tetapi izinkan nama kanonik 'Pajak' untuk sinkronisasi otomatis dari rekap.
-- ------------------------------------------------------------------------------
ALTER TABLE public.expense_categories
    DROP CONSTRAINT IF EXISTS chk_expense_categories_not_auto_computed;

ALTER TABLE public.expense_categories
    ADD CONSTRAINT chk_expense_categories_not_auto_computed
    CHECK (name !~* 'insentif' AND (name !~* 'pajak' OR name = 'Pajak'));

INSERT INTO public.expense_categories (name)
VALUES
    ('Listrik/Air'),
    ('Wifi'),
    ('Operasional'),
    ('Iuran'),
    ('Gaji'),
    ('Pajak'),
    ('Sewa')
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 3. Fungsi sinkronisasi satu bulan dari daily_financial_recaps ke
--    monthly_revenues dan expenses (SECURITY DEFINER).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_financial_recap_month(p_period_month DATE)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_month DATE;
    v_next_month DATE;
    v_row_count INTEGER;
    v_omzet_moka NUMERIC(14,2);
    v_tax NUMERIC(14,2);
    v_gofood NUMERIC(14,2);
    v_shopee_food NUMERIC(14,2);
    v_listrik_air NUMERIC(14,2);
    v_wifi NUMERIC(14,2);
    v_operasional NUMERIC(14,2);
    v_iuran NUMERIC(14,2);
    v_gaji NUMERIC(14,2);
    v_pajak NUMERIC(14,2);
    v_sewa NUMERIC(14,2);
    v_actor_id UUID;
    v_ym TEXT;
    v_cat_id UUID;
    v_cat RECORD;
BEGIN
    IF p_period_month IS NULL THEN
        RETURN;
    END IF;

    v_month := date_trunc('month', p_period_month)::date;
    v_next_month := (v_month + INTERVAL '1 month')::date;
    v_ym := to_char(v_month, 'YYYY-MM');

    SELECT
        COUNT(*)::integer,
        COALESCE(round(SUM(d.omzet_moka), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.tax), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.gofood), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.shopee_food), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_listrik_air), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_wifi), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_operasional), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_iuran), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_gaji), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_pajak), 2), 0)::numeric(14,2),
        COALESCE(round(SUM(d.expense_sewa), 2), 0)::numeric(14,2)
    INTO
        v_row_count,
        v_omzet_moka,
        v_tax,
        v_gofood,
        v_shopee_food,
        v_listrik_air,
        v_wifi,
        v_operasional,
        v_iuran,
        v_gaji,
        v_pajak,
        v_sewa
    FROM public.daily_financial_recaps d
    WHERE d.entry_date >= v_month
      AND d.entry_date < v_next_month;

    -- Jika bulan tidak memiliki rekap harian, hapus turunan bulanan & pengeluarannya.
    IF v_row_count = 0 THEN
        DELETE FROM public.monthly_revenues
        WHERE period_month = v_month;

        DELETE FROM public.expenses
        WHERE expense_date >= v_month
          AND expense_date < v_next_month;

        RETURN;
    END IF;

    -- Tentukan actor UUID yang valid (fallback ke updated_by / created_by saat backfill)
    SELECT COALESCE(
        auth.uid(),
        (
            SELECT d.updated_by
            FROM public.daily_financial_recaps d
            WHERE d.entry_date >= v_month
              AND d.entry_date < v_next_month
              AND d.updated_by IS NOT NULL
            ORDER BY d.updated_at DESC
            LIMIT 1
        ),
        (
            SELECT d.created_by
            FROM public.daily_financial_recaps d
            WHERE d.entry_date >= v_month
              AND d.entry_date < v_next_month
            ORDER BY d.updated_at DESC
            LIMIT 1
        )
    ) INTO v_actor_id;

    -- 3a. Upsert monthly_revenues (nett_income dihitung otomatis oleh GENERATED column)
    INSERT INTO public.monthly_revenues (
        period_month,
        omzet_moka,
        tax,
        gofood,
        shopee_food,
        notes,
        created_by,
        updated_by
    )
    VALUES (
        v_month,
        v_omzet_moka,
        v_tax,
        v_gofood,
        v_shopee_food,
        'Otomatis dari Rekapan Keuangan',
        v_actor_id,
        v_actor_id
    )
    ON CONFLICT (period_month) DO UPDATE SET
        omzet_moka = EXCLUDED.omzet_moka,
        tax = EXCLUDED.tax,
        gofood = EXCLUDED.gofood,
        shopee_food = EXCLUDED.shopee_food,
        notes = EXCLUDED.notes,
        updated_by = EXCLUDED.updated_by;

    -- 3b. Rebuild expenses bulan tersebut per kategori.
    --     Hanya kategori dengan total > 0 yang dibuatkan baris (CHECK amount > 0).
    DELETE FROM public.expenses
    WHERE expense_date >= v_month
      AND expense_date < v_next_month;

    FOR v_cat IN
        SELECT cat_name, cat_amount
        FROM (
            VALUES
                ('Listrik/Air'::text, v_listrik_air),
                ('Wifi'::text, v_wifi),
                ('Operasional'::text, v_operasional),
                ('Iuran'::text, v_iuran),
                ('Gaji'::text, v_gaji),
                ('Pajak'::text, v_pajak),
                ('Sewa'::text, v_sewa)
        ) AS t(cat_name, cat_amount)
        WHERE cat_amount > 0
    LOOP
        INSERT INTO public.expense_categories (name)
        VALUES (v_cat.cat_name)
        ON CONFLICT (name) DO NOTHING;

        SELECT id INTO v_cat_id
        FROM public.expense_categories
        WHERE name = v_cat.cat_name
        LIMIT 1;

        INSERT INTO public.expenses (
            category_id,
            expense_date,
            amount,
            payment_reference,
            notes,
            created_by
        )
        VALUES (
            v_cat_id,
            v_month,
            v_cat.cat_amount,
            'REKAP-' || v_ym,
            'Otomatis dari Rekapan Keuangan (' || v_ym || ')',
            v_actor_id
        );
    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_financial_recap_month(DATE) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. Trigger pada daily_financial_recaps (INSERT / UPDATE / DELETE)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trg_sync_daily_financial_recaps()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM public.sync_financial_recap_month(OLD.entry_date);
        RETURN OLD;
    ELSIF TG_OP = 'INSERT' THEN
        PERFORM public.sync_financial_recap_month(NEW.entry_date);
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        IF date_trunc('month', OLD.entry_date) IS DISTINCT FROM date_trunc('month', NEW.entry_date) THEN
            PERFORM public.sync_financial_recap_month(OLD.entry_date);
        END IF;
        PERFORM public.sync_financial_recap_month(NEW.entry_date);
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_sync_daily_financial_recaps() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_daily_financial_recaps_sync ON public.daily_financial_recaps;
CREATE TRIGGER trg_daily_financial_recaps_sync
AFTER INSERT OR UPDATE OR DELETE ON public.daily_financial_recaps
FOR EACH ROW EXECUTE FUNCTION public.trg_sync_daily_financial_recaps();

-- ------------------------------------------------------------------------------
-- 5. Kunci monthly_revenues & expenses menjadi read-only bagi authenticated.
--    Semua pembaca (get_hpp_month, Laba Rugi, Revenue, Pengeluaran, Budget)
--    tetap bisa SELECT seperti biasa.
-- ------------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON public.monthly_revenues FROM authenticated;
DROP POLICY IF EXISTS "monthly_revenues_insert_admin" ON public.monthly_revenues;
DROP POLICY IF EXISTS "monthly_revenues_update_admin" ON public.monthly_revenues;
DROP POLICY IF EXISTS "monthly_revenues_delete_admin" ON public.monthly_revenues;

REVOKE INSERT, UPDATE, DELETE ON public.expenses FROM authenticated;
DROP POLICY IF EXISTS "expenses_insert_admin" ON public.expenses;
DROP POLICY IF EXISTS "expenses_update_admin" ON public.expenses;

-- ------------------------------------------------------------------------------
-- 6. Backfill seluruh bulan yang ada (termasuk 2026-11) agar monthly_revenues
--    dan expenses sinkron 100% dengan daily_financial_recaps.
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    v_month DATE;
BEGIN
    FOR v_month IN
        SELECT DISTINCT m
        FROM (
            SELECT date_trunc('month', entry_date)::date AS m FROM public.daily_financial_recaps
            UNION
            SELECT period_month AS m FROM public.monthly_revenues
            UNION
            SELECT date_trunc('month', expense_date)::date AS m FROM public.expenses
        ) all_months
        ORDER BY m
    LOOP
        PERFORM public.sync_financial_recap_month(v_month);
    END LOOP;
END;
$$;
