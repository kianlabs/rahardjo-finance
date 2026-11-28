-- ==============================================================================
-- Rahardjo Coffee — Security, Integrity & Audit Hardening
-- Migration: 20261128000004_audit_hardening.sql
--
-- Cakupan:
--   1. Backup & Restore (C-1): semua 33 tabel bisnis, skip trigger re-sync saat
--      restore, strip kolom GENERATED ALWAYS, filter kolom auth.users, dan guard
--      minimal 1 ADMIN aktif sebelum commit.
--   2. Sync Financial Recap Month (C-2, H-2): advisory lock per bulan, partial
--      unique index REKAP-*, dan scope DELETE expenses hanya ke REKAP-YYYY-MM
--      agar pengeluaran non-rekap tidak terhapus.
--   3. Delete Shift Report Boundary (H-3): BARISTA tidak boleh menghapus laporan
--      SUBMITTED yang sudah memiliki omzet (shift_revenues); field revenue_removed
--      hanya dikembalikan ke ADMIN.
--   4. BARISTA & Deactivated User Guard (H-4, M-4): lindungi monthly_warning_threshold
--      pada check_item_barista_restricted_columns(), ganti SELECT USING (true)
--      menjadi get_current_user_role() IN ('ADMIN', 'BARISTA'), dan blokir user
--      nonaktif pada profiles_update_self_name serta shift_auto_opening().
--   5. HPP get_hpp_month (H-1, M-1): bucket SHIFT_REPORT berdasarkan report_date
--      (dengan fallback shift_report_deletions), cegah double-counting WAC antara
--      goods_receipt_lines dan monthly_purchases, serta abaikan baris biaya 0.
--   6. Defense-in-Depth (L-1, L-2, L-3, L-5): REVOKE EXECUTE dari anon pada RPC
--      SECURITY DEFINER lama, kunci privilege backup_logs, set search_path pada
--      semua trigger function SECURITY INVOKER, dan default counted_on WIB.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Sync Financial Recap Month: partial unique index + advisory lock + scoped
--    DELETE + skip trigger saat restore_backup (C-1, C-2, H-2)
-- ------------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_expenses_recap_sync
    ON public.expenses (category_id, expense_date, payment_reference)
    WHERE payment_reference LIKE 'REKAP-%';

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

    -- Serialisasi sinkronisasi per bulan agar update paralel tidak saling menimpa.
    PERFORM pg_advisory_xact_lock(hashtext('sync_financial_recap_month:' || v_ym));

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

    -- Jika bulan tidak memiliki rekap harian, hapus turunan bulanan & baris REKAP saja.
    IF v_row_count = 0 THEN
        DELETE FROM public.monthly_revenues
        WHERE period_month = v_month;

        DELETE FROM public.expenses
        WHERE expense_date >= v_month
          AND expense_date < v_next_month
          AND payment_reference = 'REKAP-' || v_ym;

        RETURN;
    END IF;

    -- Tentukan actor UUID yang valid (fallback ke updated_by / created_by saat backfill).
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

    -- Rebuild hanya baris expenses yang berasal dari sinkronisasi REKAP bulan ini.
    DELETE FROM public.expenses
    WHERE expense_date >= v_month
      AND expense_date < v_next_month
      AND payment_reference = 'REKAP-' || v_ym;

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

CREATE OR REPLACE FUNCTION public.trg_sync_daily_financial_recaps()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin')
       AND current_setting('app.restoring_backup', true) = 'on' THEN
        IF TG_OP = 'DELETE' THEN
            RETURN OLD;
        ELSE
            RETURN NEW;
        END IF;
    END IF;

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

-- ------------------------------------------------------------------------------
-- 2. Backup & Restore lengkap untuk semua 33 tabel bisnis (C-1)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.export_backup_data()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
    v_tables TEXT[] := ARRAY[
        'profiles', 'categories', 'units', 'vendors', 'storage_locations',
        'shifts', 'items', 'item_unit_conversions',
        'goods_receipts', 'goods_receipt_lines',
        'inventory_movements', 'inventory_movement_lines',
        'shift_reports', 'shift_report_lines', 'shift_transfer_allocations',
        'shift_revenues', 'stocktakes', 'stocktake_lines',
        'shift_report_corrections', 'expense_categories', 'expenses',
        'budget_periods', 'budget_lines', 'purchases', 'purchase_lines',
        'payments', 'application_settings',
        'shift_report_deletions', 'monthly_revenues', 'monthly_purchases',
        'warehouse_stocks', 'daily_financial_recaps', 'monthly_incentives'
    ];
    v_result JSONB := '{}'::jsonb;
    v_counts JSONB := '{}'::jsonb;
    v_total INT := 0;
    v_tbl TEXT;
    v_rows JSONB;
    v_n INT;
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: backup hanya untuk ADMIN.' USING ERRCODE = '42501';
    END IF;

    FOREACH v_tbl IN ARRAY v_tables LOOP
        EXECUTE format(
            'SELECT COALESCE(jsonb_agg(to_jsonb(t)), %L::jsonb) FROM %I t',
            '[]', v_tbl
        ) INTO v_rows;
        v_result := jsonb_set(v_result, ARRAY[v_tbl], v_rows);
        v_n := jsonb_array_length(v_rows);
        v_counts := jsonb_set(v_counts, ARRAY[v_tbl], to_jsonb(v_n));
        v_total := v_total + v_n;
    END LOOP;

    INSERT INTO public.backup_logs
        (created_by, action, table_counts, total_records, status, verification_status)
    VALUES
        (auth.uid(), 'backup', v_counts, v_total, 'success', 'generated');

    RETURN v_result;
END;
$fn$;

REVOKE ALL ON FUNCTION public.export_backup_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.export_backup_data() TO authenticated;

DROP FUNCTION IF EXISTS public.restore_backup_impl(JSONB);

CREATE OR REPLACE FUNCTION public.restore_backup(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
    v_counts JSONB := '{}'::jsonb;
    v_skipped JSONB := '{}'::jsonb;
    v_total INT := 0;
    v_skipped_total INT := 0;
    v_spec RECORD;
    v_rows JSONB;
    v_filtered JSONB;
    v_auth_col TEXT;
    v_n INT;
    v_s INT;
    v_cols TEXT;
    v_unknown TEXT;
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: restore hanya untuk ADMIN.' USING ERRCODE = '42501';
    END IF;

    IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
        RAISE EXCEPTION 'Payload restore tidak valid: harus objek JSON.' USING ERRCODE = '22023';
    END IF;
    IF (p_payload->'metadata'->>'version') IS DISTINCT FROM '1.0' THEN
        RAISE EXCEPTION 'Versi payload backup tidak didukung: % (harus 1.0).',
            (p_payload->'metadata'->>'version') USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(p_payload->'tables') <> 'object' THEN
        RAISE EXCEPTION 'Payload restore tidak valid: "tables" harus objek JSON.' USING ERRCODE = '22023';
    END IF;

    -- Tolak tabel yang tidak dikenal sebelum ada data yang dihapus.
    SELECT string_agg(k, ', ') INTO v_unknown
    FROM jsonb_object_keys(p_payload->'tables') k
    WHERE k NOT IN (
        'profiles', 'categories', 'units', 'vendors', 'storage_locations',
        'shifts', 'items', 'item_unit_conversions',
        'goods_receipts', 'goods_receipt_lines',
        'inventory_movements', 'inventory_movement_lines',
        'shift_reports', 'shift_report_lines', 'shift_transfer_allocations',
        'shift_revenues', 'stocktakes', 'stocktake_lines',
        'shift_report_corrections', 'expense_categories', 'expenses',
        'budget_periods', 'budget_lines', 'purchases', 'purchase_lines',
        'payments', 'application_settings',
        'shift_report_deletions', 'monthly_revenues', 'monthly_purchases',
        'warehouse_stocks', 'daily_financial_recaps', 'monthly_incentives'
    );
    IF v_unknown IS NOT NULL THEN
        RAISE EXCEPTION 'Payload restore memuat tabel yang tidak dikenal: %.', v_unknown
            USING ERRCODE = '22023';
    END IF;

    -- Validasi kelengkapan: semua 33 tabel wajib ada dan berupa array.
    FOR v_spec IN
        SELECT * FROM (VALUES
            ('profiles', 'id', ''),
            ('categories', '', ''),
            ('units', '', ''),
            ('vendors', '', ''),
            ('storage_locations', '', ''),
            ('shifts', '', ''),
            ('items', '', ''),
            ('item_unit_conversions', '', ''),
            ('goods_receipts', 'received_by', ''),
            ('goods_receipt_lines', '', 'base_quantity,subtotal,unit_cost_base'),
            ('inventory_movements', 'created_by', ''),
            ('inventory_movement_lines', '', ''),
            ('shift_reports', 'incharge_id', ''),
            ('shift_report_lines', '', 'closing_calculated'),
            ('shift_transfer_allocations', '', ''),
            ('shift_revenues', 'entered_by', ''),
            ('stocktakes', 'created_by', ''),
            ('stocktake_lines', '', ''),
            ('shift_report_corrections', 'corrected_by', ''),
            ('expense_categories', '', ''),
            ('expenses', 'created_by', ''),
            ('budget_periods', '', ''),
            ('budget_lines', '', ''),
            ('purchases', 'created_by', ''),
            ('purchase_lines', '', 'line_total'),
            ('payments', '', ''),
            ('application_settings', '', ''),
            ('shift_report_deletions', 'incharge_id,deleted_by', ''),
            ('monthly_revenues', 'created_by,updated_by', 'nett_income'),
            ('monthly_purchases', 'created_by,updated_by', 'total_price,budget'),
            ('warehouse_stocks', 'created_by,updated_by', ''),
            ('daily_financial_recaps', 'created_by,updated_by', 'nett_income,total_pengeluaran'),
            ('monthly_incentives', 'created_by,updated_by', '')
        ) AS s(tbl, auth_cols, gen_cols)
    LOOP
        v_rows := p_payload->'tables'->v_spec.tbl;
        IF v_rows IS NULL THEN
            RAISE EXCEPTION 'Payload backup tidak lengkap: tabel % hilang.', v_spec.tbl
                USING ERRCODE = '22023';
        END IF;
        IF jsonb_typeof(v_rows) <> 'array' THEN
            RAISE EXCEPTION 'Payload backup tidak valid: tabel % harus berupa array.', v_spec.tbl
                USING ERRCODE = '22023';
        END IF;
    END LOOP;

    -- Aktifkan flag restore agar trigger auto-opening & recap-sync dilewati selama pemulihan.
    PERFORM set_config('app.restoring_backup', 'on', true);

    TRUNCATE TABLE
        profiles, categories, units, vendors, storage_locations,
        shifts, items, item_unit_conversions,
        goods_receipts, goods_receipt_lines,
        inventory_movements, inventory_movement_lines,
        shift_reports, shift_report_lines, shift_transfer_allocations,
        shift_revenues, stocktakes, stocktake_lines,
        shift_report_corrections, expense_categories, expenses,
        budget_periods, budget_lines, purchases, purchase_lines,
        payments, application_settings,
        shift_report_deletions, monthly_revenues, monthly_purchases,
        warehouse_stocks, daily_financial_recaps, monthly_incentives
    RESTART IDENTITY CASCADE;

    FOR v_spec IN
        SELECT * FROM (VALUES
            ('profiles', 'id', ''),
            ('categories', '', ''),
            ('units', '', ''),
            ('vendors', '', ''),
            ('storage_locations', '', ''),
            ('shifts', '', ''),
            ('items', '', ''),
            ('item_unit_conversions', '', ''),
            ('goods_receipts', 'received_by', ''),
            ('goods_receipt_lines', '', 'base_quantity,subtotal,unit_cost_base'),
            ('inventory_movements', 'created_by', ''),
            ('inventory_movement_lines', '', ''),
            ('shift_reports', 'incharge_id', ''),
            ('shift_report_lines', '', 'closing_calculated'),
            ('shift_transfer_allocations', '', ''),
            ('shift_revenues', 'entered_by', ''),
            ('stocktakes', 'created_by', ''),
            ('stocktake_lines', '', ''),
            ('shift_report_corrections', 'corrected_by', ''),
            ('expense_categories', '', ''),
            ('expenses', 'created_by', ''),
            ('budget_periods', '', ''),
            ('budget_lines', '', ''),
            ('purchases', 'created_by', ''),
            ('purchase_lines', '', 'line_total'),
            ('payments', '', ''),
            ('application_settings', '', ''),
            ('shift_report_deletions', 'incharge_id,deleted_by', ''),
            ('monthly_revenues', 'created_by,updated_by', 'nett_income'),
            ('monthly_purchases', 'created_by,updated_by', 'total_price,budget'),
            ('warehouse_stocks', 'created_by,updated_by', ''),
            ('daily_financial_recaps', 'created_by,updated_by', 'nett_income,total_pengeluaran'),
            ('monthly_incentives', 'created_by,updated_by', '')
        ) AS s(tbl, auth_cols, gen_cols)
    LOOP
        v_rows := p_payload->'tables'->v_spec.tbl;

        -- Hapus kolom GENERATED ALWAYS dari JSON (dihitung ulang otomatis).
        IF v_spec.gen_cols <> '' THEN
            SELECT COALESCE(jsonb_agg(row - string_to_array(v_spec.gen_cols, ',')), '[]'::jsonb)
              INTO v_rows
              FROM jsonb_array_elements(v_rows) row;
        END IF;

        -- Lewati baris yang merujuk auth.users yang sudah tidak ada (kolom nullable boleh NULL).
        v_s := 0;
        IF v_spec.auth_cols <> '' THEN
            FOREACH v_auth_col IN ARRAY string_to_array(v_spec.auth_cols, ',') LOOP
                SELECT COALESCE(jsonb_agg(row), '[]'::jsonb)
                  INTO v_filtered
                  FROM jsonb_array_elements(v_rows) row
                 WHERE (row->>v_auth_col) IS NULL
                    OR (row->>v_auth_col)::uuid IN (SELECT id FROM auth.users);
                v_s := v_s + (jsonb_array_length(v_rows) - jsonb_array_length(v_filtered));
                v_rows := v_filtered;
            END LOOP;
        END IF;

        -- INSERT hanya kolom non-generated (kolom generated dihitung otomatis).
        SELECT string_agg(quote_ident(column_name), ', ')
          INTO v_cols
          FROM information_schema.columns
         WHERE table_schema = 'public'
           AND table_name = v_spec.tbl
           AND is_generated = 'NEVER';

        EXECUTE format(
            'INSERT INTO %I (%s) SELECT %s FROM jsonb_populate_recordset(NULL::%I, $1)',
            v_spec.tbl, v_cols, v_cols, v_spec.tbl
        ) USING v_rows;

        v_n := jsonb_array_length(v_rows);
        v_counts := jsonb_set(v_counts, ARRAY[v_spec.tbl], to_jsonb(v_n));
        v_total := v_total + v_n;
        IF v_s > 0 THEN
            v_skipped := jsonb_set(v_skipped, ARRAY[v_spec.tbl], to_jsonb(v_s));
            v_skipped_total := v_skipped_total + v_s;
        END IF;
    END LOOP;

    PERFORM set_config('app.restoring_backup', '', true);

    -- Pastikan minimal satu ADMIN aktif masih tersisa sebelum transaksi di-commit.
    IF NOT EXISTS (
        SELECT 1 FROM public.profiles WHERE role = 'ADMIN' AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Restore dibatalkan: minimal satu akun ADMIN aktif harus tersisa setelah pemulihan.'
            USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.backup_logs
        (created_by, action, table_counts, total_records, status, verification_status)
    VALUES
        (auth.uid(), 'restore', v_counts, v_total, 'success', 'restored');

    RETURN jsonb_build_object(
        'restored', v_counts,
        'skipped', v_skipped,
        'total_restored', v_total,
        'total_skipped', v_skipped_total
    );
END;
$fn$;

REVOKE ALL ON FUNCTION public.restore_backup(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_backup(JSONB) TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Delete Shift Report Boundary (H-3)
--    BARISTA tidak boleh menghapus laporan SUBMITTED yang sudah memiliki omzet;
--    field revenue_removed hanya disertakan untuk ADMIN.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_shift_report(
    p_report_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
    v_report RECORD;
    v_bar_loc_id UUID;
    v_reason TEXT;
    v_revenue_amount NUMERIC;
    v_snapshot JSONB;
    v_date_str TEXT;
    v_type_row RECORD;
    v_mov_type TEXT;
    v_mov_id UUID;
    v_reversed_count INT := 0;
    v_deletion_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL OR v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun tidak aktif atau profil tidak ditemukan.' USING ERRCODE = '42501';
    END IF;

    v_reason := NULLIF(btrim(COALESCE(p_reason, '')), '');
    IF v_reason IS NOT NULL AND char_length(v_reason) > 500 THEN
        RAISE EXCEPTION 'Alasan penghapusan maksimal 500 karakter.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_report FROM public.shift_reports WHERE id = p_report_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan shift tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_report.incharge_id != auth.uid() AND v_caller_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: Anda hanya dapat menghapus laporan shift milik sendiri atau sebagai ADMIN.'
            USING ERRCODE = '42501';
    END IF;

    IF v_report.status NOT IN ('DRAFT', 'SUBMITTED') THEN
        RAISE EXCEPTION 'Laporan shift dengan status % tidak dapat dihapus.', v_report.status
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1 FROM public.shift_report_lines
    WHERE shift_report_id = p_report_id
    ORDER BY item_id ASC
    FOR UPDATE;

    PERFORM 1 FROM public.items
    WHERE id IN (SELECT item_id FROM public.shift_report_lines WHERE shift_report_id = p_report_id)
    ORDER BY id ASC
    FOR UPDATE;

    SELECT amount INTO v_revenue_amount
    FROM public.shift_revenues
    WHERE shift_report_id = p_report_id
    FOR UPDATE;

    -- H-3: Lindungi data omzet ADMIN-only dari penghapusan oleh non-ADMIN pada laporan SUBMITTED.
    IF v_caller_role IS DISTINCT FROM 'ADMIN'
       AND v_report.status = 'SUBMITTED'
       AND v_revenue_amount IS NOT NULL THEN
        RAISE EXCEPTION 'Laporan shift yang sudah memiliki omzet hanya dapat dihapus oleh ADMIN.'
            USING ERRCODE = '42501';
    END IF;

    v_snapshot := jsonb_build_object(
        'notes', v_report.notes,
        'submitted_at', v_report.submitted_at,
        'revenue_amount', v_revenue_amount,
        'lines', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'item_id', l.item_id,
                'opening_qty', l.opening_qty,
                'incoming_1_qty', l.incoming_1_qty,
                'incoming_2_qty', l.incoming_2_qty,
                'sold_qty', l.sold_qty,
                'calibration_qty', l.calibration_qty,
                'waste_qty', l.waste_qty,
                'waste_reason', l.waste_reason,
                'closing_qty', l.closing_qty
            ) ORDER BY l.item_id), '[]'::jsonb)
            FROM public.shift_report_lines l
            WHERE l.shift_report_id = p_report_id
        )
    );

    IF v_report.status = 'SUBMITTED' THEN
        SELECT id INTO v_bar_loc_id
        FROM public.storage_locations
        WHERE code = 'BAR_OPS' AND is_active = true;

        IF v_bar_loc_id IS NULL THEN
            RAISE EXCEPTION 'Lokasi BAR_OPS belum dikonfigurasi atau tidak aktif.';
        END IF;

        DROP TABLE IF EXISTS pg_temp.tmp_shift_del_nets;
        CREATE TEMP TABLE tmp_shift_del_nets (
            movement_type TEXT NOT NULL,
            item_id UUID NOT NULL,
            qty NUMERIC NOT NULL
        ) ON COMMIT DROP;

        INSERT INTO tmp_shift_del_nets (movement_type, item_id, qty)
        SELECT p.movement_type, p.item_id, p.qty - COALESCE(r.qty, 0)
        FROM (
            SELECT m.movement_type, ml.item_id, SUM(ml.base_quantity) AS qty
            FROM public.inventory_movements m
            JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
            WHERE m.reference_type = 'SHIFT_REPORT'
              AND m.reference_id = p_report_id
              AND m.movement_type IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED')
              AND m.from_location_id = v_bar_loc_id
            GROUP BY m.movement_type, ml.item_id
        ) p
        LEFT JOIN (
            SELECT CASE
                       WHEN m.notes LIKE 'KOREKSI: offset %' THEN substr(m.notes, length('KOREKSI: offset ') + 1)
                       WHEN m.notes LIKE 'HAPUS: offset %' THEN substr(m.notes, length('HAPUS: offset ') + 1)
                   END AS movement_type,
                   ml.item_id,
                   SUM(ml.base_quantity) AS qty
            FROM public.inventory_movements m
            JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
            WHERE m.reference_type = 'SHIFT_REPORT'
              AND m.reference_id = p_report_id
              AND m.to_location_id = v_bar_loc_id
              AND (m.notes LIKE 'KOREKSI: offset %' OR m.notes LIKE 'HAPUS: offset %')
            GROUP BY 1, ml.item_id
        ) r ON r.movement_type = p.movement_type AND r.item_id = p.item_id;

        IF EXISTS (SELECT 1 FROM tmp_shift_del_nets WHERE qty < 0) THEN
            RAISE EXCEPTION 'Pembatalan stok tidak konsisten: offset melebihi pemakaian yang tercatat.'
                USING ERRCODE = '22023';
        END IF;

        v_date_str := to_char(v_report.report_date, 'YYYYMMDD') || '-' || substring(p_report_id::text, 1, 6);

        FOR v_type_row IN
            SELECT DISTINCT movement_type
            FROM tmp_shift_del_nets
            WHERE qty > 0
            ORDER BY movement_type
        LOOP
            v_mov_type := v_type_row.movement_type;
            INSERT INTO public.inventory_movements (
                movement_number, movement_type, from_location_id, to_location_id,
                reference_type, reference_id, created_by, occurred_at, notes
            ) VALUES (
                'MOV-DEL-' || v_mov_type || '-' || v_date_str,
                'STOCKTAKE_ADJUSTMENT',
                NULL,
                v_bar_loc_id,
                'SHIFT_REPORT',
                p_report_id,
                auth.uid(),
                now(),
                'HAPUS: offset ' || v_mov_type
            ) RETURNING id INTO v_mov_id;

            INSERT INTO public.inventory_movement_lines (
                movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
            )
            SELECT v_mov_id, n.item_id, n.qty, i.base_unit_id, n.qty, i.default_unit_cost
            FROM tmp_shift_del_nets n
            JOIN public.items i ON i.id = n.item_id
            WHERE n.movement_type = v_mov_type AND n.qty > 0;

            v_reversed_count := v_reversed_count + 1;
        END LOOP;
    END IF;

    INSERT INTO public.shift_report_deletions (
        shift_report_id, report_date, shift_id, incharge_id,
        previous_status, deleted_by, reason, report_snapshot
    ) VALUES (
        p_report_id, v_report.report_date, v_report.shift_id, v_report.incharge_id,
        v_report.status, auth.uid(), v_reason, v_snapshot
    ) RETURNING id INTO v_deletion_id;

    PERFORM set_config('app.invoking_rpc', 'delete_shift_report', true);

    DELETE FROM public.shift_transfer_allocations WHERE shift_report_id = p_report_id;
    DELETE FROM public.shift_revenues WHERE shift_report_id = p_report_id;
    DELETE FROM public.shift_report_lines WHERE shift_report_id = p_report_id;
    DELETE FROM public.shift_reports WHERE id = p_report_id;

    PERFORM set_config('app.invoking_rpc', '', true);

    IF v_caller_role = 'ADMIN' THEN
        RETURN jsonb_build_object(
            'success', true,
            'report_id', p_report_id,
            'previous_status', v_report.status,
            'deletion_id', v_deletion_id,
            'reversed_movements', v_reversed_count,
            'revenue_removed', v_revenue_amount IS NOT NULL
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'report_id', p_report_id,
        'previous_status', v_report.status,
        'deletion_id', v_deletion_id,
        'reversed_movements', v_reversed_count
    );
END;
$fn$;

REVOKE ALL ON FUNCTION public.delete_shift_report(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_shift_report(UUID, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. BARISTA Master Data Guard & Deactivated User Guard (H-4, M-4)
--    Catatan: migrasi 20261118000002 (diuji 01 UJI 5C & 07) mengizinkan BARISTA
--    edit master data dasar; di sini kita tambahkan guard monthly_warning_threshold
--    dan mencabut akses baca/tulis pengguna nonaktif (is_active = false).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_item_barista_restricted_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'BARISTA' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.default_unit_cost IS DISTINCT FROM 0 THEN
            RAISE EXCEPTION 'Akses ditolak: harga acuan hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
        IF NEW.monthly_usage_limit IS NOT NULL THEN
            RAISE EXCEPTION 'Akses ditolak: batas pemakaian hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
        IF NEW.monthly_warning_threshold IS NOT NULL THEN
            RAISE EXCEPTION 'Akses ditolak: ambang peringatan bulanan hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
    ELSE
        IF NEW.default_unit_cost IS DISTINCT FROM OLD.default_unit_cost THEN
            RAISE EXCEPTION 'Akses ditolak: harga acuan hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
        IF NEW.monthly_usage_limit IS DISTINCT FROM OLD.monthly_usage_limit THEN
            RAISE EXCEPTION 'Akses ditolak: batas pemakaian hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
        IF NEW.monthly_warning_threshold IS DISTINCT FROM OLD.monthly_warning_threshold THEN
            RAISE EXCEPTION 'Akses ditolak: ambang peringatan bulanan hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- Ganti SELECT USING (true) agar akun nonaktif (get_current_user_role() IS NULL) langsung kehilangan akses baca.
DROP POLICY IF EXISTS "categories_select" ON public.categories;
CREATE POLICY "categories_select" ON public.categories
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "units_select" ON public.units;
CREATE POLICY "units_select" ON public.units
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "vendors_select" ON public.vendors;
CREATE POLICY "vendors_select" ON public.vendors
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "locations_select" ON public.storage_locations;
CREATE POLICY "locations_select" ON public.storage_locations
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "items_select" ON public.items;
CREATE POLICY "items_select" ON public.items
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "conversions_select" ON public.item_unit_conversions;
CREATE POLICY "conversions_select" ON public.item_unit_conversions
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "movements_select" ON public.inventory_movements;
CREATE POLICY "movements_select" ON public.inventory_movements
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "movement_lines_select" ON public.inventory_movement_lines;
CREATE POLICY "movement_lines_select" ON public.inventory_movement_lines
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "shifts_select" ON public.shifts;
CREATE POLICY "shifts_select" ON public.shifts
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "shift_reports_select" ON public.shift_reports;
CREATE POLICY "shift_reports_select" ON public.shift_reports
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "shift_lines_select" ON public.shift_report_lines;
CREATE POLICY "shift_lines_select" ON public.shift_report_lines
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "shift_allocations_select" ON public.shift_transfer_allocations;
CREATE POLICY "shift_allocations_select" ON public.shift_transfer_allocations
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "stocktakes_select" ON public.stocktakes;
CREATE POLICY "stocktakes_select" ON public.stocktakes
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "stocktake_lines_select" ON public.stocktake_lines;
CREATE POLICY "stocktake_lines_select" ON public.stocktake_lines
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "shift_corrections_select" ON public.shift_report_corrections;
CREATE POLICY "shift_corrections_select" ON public.shift_report_corrections
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

-- Akun nonaktif tidak boleh mengubah namanya sendiri.
DROP POLICY IF EXISTS "profiles_update_self_name" ON public.profiles;
CREATE POLICY "profiles_update_self_name"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id AND is_active = true)
WITH CHECK (
    auth.uid() = id AND
    is_active = true AND
    role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()) AND
    is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
);

-- Guard akun aktif pada shift_auto_opening().
CREATE OR REPLACE FUNCTION public.shift_auto_opening(p_report_id UUID, p_item_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_report_date DATE;
    v_shift_code TEXT;
    v_bar_loc_id UUID;
    v_latest DATE;
    v_prev_closing NUMERIC;
    v_stock NUMERIC;
    v_transfers NUMERIC;
    v_claimed NUMERIC;
BEGIN
    IF (auth.uid() IS NOT NULL OR current_setting('role', true) = 'authenticated')
       AND public.get_current_user_role() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: akun tidak aktif atau pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT r.report_date, s.code
    INTO v_report_date, v_shift_code
    FROM public.shift_reports r
    JOIN public.shifts s ON s.id = r.shift_id
    WHERE r.id = p_report_id;

    IF v_report_date IS NULL THEN
        RETURN NULL;
    END IF;

    -- Aturan Awal Bulan: tanggal 1 SHIFT_1 boleh diisi manual oleh barista/admin di DRAFT.
    IF EXTRACT(DAY FROM v_report_date) = 1 AND v_shift_code = 'SHIFT_1' THEN
        RETURN NULL;
    END IF;

    -- Serah Terima Shift 2: ambil Close Shift 1 pada tanggal yang sama jika sudah SUBMITTED/LOCKED.
    IF v_shift_code = 'SHIFT_2' THEN
        SELECT l.closing_qty
        INTO v_prev_closing
        FROM public.shift_reports r
        JOIN public.shifts s ON s.id = r.shift_id
        JOIN public.shift_report_lines l ON l.shift_report_id = r.id
        WHERE r.report_date = v_report_date
          AND s.code = 'SHIFT_1'
          AND r.status IN ('SUBMITTED', 'LOCKED')
          AND l.item_id = p_item_id
        LIMIT 1;

        IF v_prev_closing IS NOT NULL THEN
            RETURN GREATEST(0, v_prev_closing);
        END IF;
    END IF;

    -- Setelah awal bulan (tanggal > 1, atau Shift 2 tanpa Shift 1 hari ini):
    -- ambil Close dari laporan shift SUBMITTED/LOCKED paling akhir sebelum (tanggal, shift) ini.
    SELECT l.closing_qty
    INTO v_prev_closing
    FROM public.shift_reports r
    JOIN public.shifts s ON s.id = r.shift_id
    JOIN public.shift_report_lines l ON l.shift_report_id = r.id
    WHERE r.id <> p_report_id
      AND r.status IN ('SUBMITTED', 'LOCKED')
      AND l.item_id = p_item_id
      AND (
          r.report_date < v_report_date
          OR (r.report_date = v_report_date AND s.code < v_shift_code)
      )
    ORDER BY r.report_date DESC, s.code DESC
    LIMIT 1;

    IF v_prev_closing IS NOT NULL THEN
        RETURN GREATEST(0, v_prev_closing);
    END IF;

    -- Pengecualian backfill: laporan lebih tua dari laporan terakhir yang sudah disubmit.
    SELECT max(report_date) INTO v_latest
    FROM public.shift_reports
    WHERE status IN ('SUBMITTED', 'LOCKED') AND id <> p_report_id;
    IF v_report_date < COALESCE(v_latest, v_report_date) THEN
        RETURN NULL;
    END IF;

    -- Fallback: saldo stok bar saat ini dikurangi transfer hari ini yang belum diklaim.
    SELECT id INTO v_bar_loc_id FROM public.storage_locations WHERE code = 'BAR_OPS';
    IF v_bar_loc_id IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(sum(stock_on_hand), 0) INTO v_stock
    FROM public.v_stock_balances
    WHERE item_id = p_item_id AND location_id = v_bar_loc_id;

    SELECT COALESCE(sum(ml.base_quantity), 0) INTO v_transfers
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
    WHERE m.movement_type = 'INTERNAL_TRANSFER'
      AND m.to_location_id = v_bar_loc_id
      AND ml.item_id = p_item_id
      AND (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date = v_report_date;

    SELECT COALESCE(sum(a.allocated_quantity), 0) INTO v_claimed
    FROM public.shift_transfer_allocations a
    JOIN public.inventory_movements m ON m.id = a.movement_id
    WHERE a.item_id = p_item_id
      AND a.shift_report_id <> p_report_id
      AND m.movement_type = 'INTERNAL_TRANSFER'
      AND m.to_location_id = v_bar_loc_id
      AND (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date = v_report_date;

    RETURN GREATEST(0, v_stock - GREATEST(0, v_transfers - v_claimed));
END;
$$;

REVOKE ALL ON FUNCTION public.shift_auto_opening(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_auto_opening(UUID, UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. HPP get_hpp_month Fixes (H-1, M-1)
--    - SHIFT_REPORT memakai report_date (fallback shift_report_deletions).
--    - goods_receipt_lines (POSTED, unit_cost_base > 0) sebagai sumber WAC utama;
--      monthly_purchases hanya dipakai jika item belum punya GR POSTED berbiaya > 0.
--    - Baris berbiaya 0 tidak mengencerkan WAC.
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

    SELECT mr.nett_income INTO v_revenue
    FROM public.monthly_revenues mr
    WHERE mr.period_month = v_start;

    IF v_revenue IS NULL THEN
        SELECT COALESCE(SUM(sr.amount), 0) INTO v_revenue
        FROM public.shift_revenues sr
        JOIN public.shift_reports r ON r.id = sr.shift_report_id
        WHERE r.report_date >= v_start AND r.report_date < v_end;
    END IF;

    RETURN QUERY
    WITH consumed AS (
        SELECT mv.item_id, SUM(mv.sign * mv.base_quantity) AS qty
        FROM (
            SELECT l.item_id,
                   l.base_quantity,
                   CASE WHEN m.movement_type = 'STOCKTAKE_ADJUSTMENT' THEN -1 ELSE 1 END AS sign,
                   COALESCE(
                       CASE WHEN m.reference_type = 'SHIFT_REPORT' AND m.reference_id IS NOT NULL THEN
                           COALESCE(
                               (SELECT sr.report_date FROM public.shift_reports sr WHERE sr.id = m.reference_id),
                               (
                                   SELECT srd.report_date
                                   FROM public.shift_report_deletions srd
                                   WHERE srd.shift_report_id = m.reference_id
                                   ORDER BY srd.deleted_at DESC
                                   LIMIT 1
                               )
                           )
                       END,
                       (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date
                   ) AS effective_date
            FROM public.inventory_movement_lines l
            JOIN public.inventory_movements m ON m.id = l.movement_id
            WHERE m.movement_type IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED')
               OR (
                   m.movement_type = 'STOCKTAKE_ADJUSTMENT'
                   AND (m.notes LIKE 'KOREKSI: offset %' OR m.notes LIKE 'HAPUS: offset %')
               )
        ) mv
        WHERE mv.effective_date >= v_start
          AND mv.effective_date < v_end
        GROUP BY mv.item_id
        HAVING SUM(mv.sign * mv.base_quantity) <> 0
    ),
    gr_costs AS (
        SELECT
            gl.item_id,
            gl.base_quantity AS qty,
            gl.unit_cost_base * gl.base_quantity AS total_cost
        FROM public.goods_receipt_lines gl
        JOIN public.goods_receipts gr ON gr.id = gl.receipt_id
        WHERE gr.status = 'POSTED'
          AND gr.received_date < v_end
          AND gl.base_quantity > 0
          AND gl.unit_cost_base > 0
    ),
    cost_entries AS (
        SELECT gc.item_id, gc.qty, gc.total_cost
        FROM gr_costs gc

        UNION ALL

        SELECT
            mp.item_id,
            mp.actual_qty AS qty,
            CASE
                WHEN mp.cost > 0 THEN mp.cost
                ELSE mp.actual_qty * mp.unit_price
            END AS total_cost
        FROM public.monthly_purchases mp
        WHERE mp.period_month < v_end
          AND mp.actual_qty > 0
          AND (mp.cost > 0 OR (mp.unit_price IS NOT NULL AND mp.unit_price > 0))
          AND NOT EXISTS (
              SELECT 1 FROM gr_costs gc WHERE gc.item_id = mp.item_id
          )
    ),
    costs AS (
        SELECT
            ce.item_id,
            SUM(ce.total_cost) / NULLIF(SUM(ce.qty), 0) AS wac
        FROM cost_entries ce
        WHERE ce.qty > 0
          AND ce.total_cost > 0
        GROUP BY ce.item_id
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

-- ------------------------------------------------------------------------------
-- 6. Defense-in-Depth (L-1, L-2, L-3, L-5)
-- ------------------------------------------------------------------------------
-- L-1: Cabut EXECUTE dari PUBLIC dan anon pada RPC SECURITY DEFINER lama.
REVOKE EXECUTE ON FUNCTION public.get_current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.post_goods_receipt(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.post_goods_receipt(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.reverse_goods_receipt(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reverse_goods_receipt(UUID, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.execute_internal_transfer(UUID, NUMERIC, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_internal_transfer(UUID, NUMERIC, UUID, TEXT, TEXT, TEXT) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.submit_shift_report(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_shift_report(UUID) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_stock_valuation() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_stock_valuation() TO authenticated;

REVOKE EXECUTE ON FUNCTION public.get_item_costs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_item_costs() TO authenticated;

-- L-2: Kunci hak tabel backup_logs (hanya SELECT untuk authenticated, difilter RLS ADMIN).
REVOKE ALL ON public.backup_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.backup_logs TO authenticated;

-- L-3: Tetapkan search_path eksplisit pada seluruh fungsi trigger SECURITY INVOKER.
ALTER FUNCTION public.check_profile_update() SET search_path = public, pg_temp;
ALTER FUNCTION public.validate_receipt_line_conversion() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_receipt_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_receipt_lines_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_shift_report_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_shift_lines_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_stocktake_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_stocktake_lines_immutable() SET search_path = public, pg_temp;
ALTER FUNCTION public.prevent_shift_correction_mutation() SET search_path = public, pg_temp;
ALTER FUNCTION public.finance_touch_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.check_item_barista_restricted_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.ensure_active_admin_remains() SET search_path = public, pg_temp;
ALTER FUNCTION public.prevent_shift_deletion_mutation() SET search_path = public, pg_temp;

-- L-5: Default tanggal stocktake memakai zona waktu operasional WIB.
ALTER TABLE public.stocktakes
    ALTER COLUMN counted_on SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date;
