-- ==============================================================================
-- Rahardjo Coffee — Backup lengkap + restore + backup_logs (G13–G17, G4)
-- Migration: 20261118000001_backup_restore.sql
-- ==============================================================================
-- MASALAH YANG DIPERBAIKI
--  * Backup Now lama hanya 7 tabel dan GAGAL di remote untuk tabel items dan
--    inventory_movement_lines: migrasi 20261116000001 mencabut SELECT tingkat
--    tabel dan hanya memberi hak pada kolom tertentu (default_unit_cost dan
--    unit_cost_snapshot sengaja disembunyikan dari BARISTA). SELECT * sebagai
--    authenticated ditolak 42501 (terverifikasi langsung ke remote 2026-11-18).
--  * Tidak ada restore sama sekali, tidak ada pencatatan backup (backup_logs).
--
-- KENAPA LEWAT RPC SECURITY DEFINER (bukan SELECT langsung dari frontend)
--  * RPC berjalan sebagai pemilik fungsi (postgres) sehingga bisa membaca
--    semua kolom termasuk biaya — tapi akses dibatasi ke ADMIN lewat
--    get_current_user_role(), pola yang sama dengan get_stock_valuation()
--    dan get_item_costs().
--  * Restore wajib atomik + urut FK + melewati RLS insert-deny di
--    inventory_movements/lines; hanya mungkin lewat RPC.
--
-- CARA MENERAPKAN KE REMOTE (tidak ada Supabase CLI / access token di sini)
--  1. Buka Supabase Dashboard > SQL Editor pada project Rahardjo Finance.
--  2. Jalankan DULU supabase/migrations/20261117000002_shift_corrections.sql
--     bila belum (remote saat ini belum memilikinya: tabel
--     shift_report_corrections dan fungsi correct_shift_report tidak
--     terekspos di API, terverifikasi 2026-11-18).
--  3. Jalankan file ini. JANGAN jalankan ke database lain.
--  4. Verifikasi: SELECT * FROM public.backup_logs; harus 0 baris tanpa error,
--     dan POST /rest/v1/rpc/export_backup_data sebagai ADMIN mengembalikan JSON.
--
-- YANG SENGAJA TIDAK DIBANGUN (keputusan client masih terbuka)
--  * Ekspor Google Sheets (G14), retensi 90 hari / 10 versi (G16),
--    verifikasi isi backup sebelum sukses (G15) — tetap JSON dulu.
--  * Tabel backup_logs sendiri TIDAK ikut di-backup (metadata, bukan data bisnis).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tabel backup_logs (G4): jejak setiap backup & restore
--    Ditulis hanya oleh RPC di bawah (SECURITY DEFINER, bypass RLS sebagai
--    pemilik fungsi). Frontend hanya membaca (ADMIN saja).
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.backup_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL CHECK (action IN ('backup', 'restore')),
    filename TEXT,
    table_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_records INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
    error_message TEXT,
    verification_status TEXT
);

ALTER TABLE public.backup_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "backup_logs_select_admin" ON public.backup_logs;
CREATE POLICY "backup_logs_select_admin" ON public.backup_logs
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

-- ------------------------------------------------------------------------------
-- 2. Fungsi export_backup_data(): snapshot SEMUA tabel bisnis sebagai JSONB
--    ADMIN-only. Mengembalikan {"tabel": [baris, ...], ...} — frontend
--    membungkusnya dengan metadata versi 1.0 yang sama seperti sebelumnya.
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
        'payments', 'application_settings'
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

REVOKE EXECUTE ON FUNCTION public.export_backup_data() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.export_backup_data() TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Fungsi restore_backup(p_payload): pulihkan snapshot JSONB versi 1.0
--    ADMIN-only, ATOMIK (satu transaksi: gagal di tengah = tidak ada yang
--    berubah). Urutan: validasi dulu -> TRUNCATE semua tabel -> INSERT urut FK.
--    * Kolom GENERATED ALWAYS (base_quantity/subtotal/unit_cost_base di
--      goods_receipt_lines, closing_calculated di shift_report_lines,
--      line_total di purchase_lines) dihapus dari JSON dan dihitung ulang
--      otomatis oleh database.
--    * Baris yang merujuk auth.users yang sudah tidak ada (mis. akun dihapus)
--      dilewati dan dihitung di "skipped" — restore tidak gagal karenanya.
--    * Payload HARUS memuat ke-27 tabel (backup hasil export selalu lengkap);
--      tabel yang hilang atau tidak dikenal ditolak sebelum ada yang dihapus.
--    * backup_logs TIDAK di-truncate: riwayat backup/restore tetap tersimpan.
-- ------------------------------------------------------------------------------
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
        'payments', 'application_settings'
    );
    IF v_unknown IS NOT NULL THEN
        RAISE EXCEPTION 'Payload restore memuat tabel yang tidak dikenal: %.', v_unknown
            USING ERRCODE = '22023';
    END IF;

    -- Validasi kelengkapan: semua 27 tabel wajib ada (dan berupa array).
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
            ('application_settings', '', '')
        ) AS s(tbl, auth_col, gen_cols)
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

    -- Semua validasi lolos: hapus data lama, lalu isi ulang urut FK.
    TRUNCATE TABLE
        profiles, categories, units, vendors, storage_locations,
        shifts, items, item_unit_conversions,
        goods_receipts, goods_receipt_lines,
        inventory_movements, inventory_movement_lines,
        shift_reports, shift_report_lines, shift_transfer_allocations,
        shift_revenues, stocktakes, stocktake_lines,
        shift_report_corrections, expense_categories, expenses,
        budget_periods, budget_lines, purchases, purchase_lines,
        payments, application_settings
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
            ('application_settings', '', '')
        ) AS s(tbl, auth_col, gen_cols)
    LOOP
        v_rows := p_payload->'tables'->v_spec.tbl;

        -- Hapus kolom GENERATED ALWAYS dari JSON (dihitung ulang otomatis).
        IF v_spec.gen_cols <> '' THEN
            SELECT COALESCE(jsonb_agg(row - string_to_array(v_spec.gen_cols, ',')), '[]'::jsonb)
              INTO v_rows
              FROM jsonb_array_elements(v_rows) row;
        END IF;

        -- Lewati baris yang merujuk auth.users yang sudah tidak ada.
        v_s := 0;
        IF v_spec.auth_col <> '' THEN
            SELECT COALESCE(jsonb_agg(row), '[]'::jsonb)
              INTO v_filtered
              FROM jsonb_array_elements(v_rows) row
             WHERE (row->>v_spec.auth_col)::uuid IN (SELECT id FROM auth.users);
            v_s := jsonb_array_length(v_rows) - jsonb_array_length(v_filtered);
            v_rows := v_filtered;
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

REVOKE EXECUTE ON FUNCTION public.restore_backup(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.restore_backup(JSONB) TO authenticated;
