-- ==============================================================================
-- Rahardjo Coffee — Backup & Restore Test Suite (G13–G17, G4, G3)
-- File: supabase/tests/06_backup_restore_test.sql
-- Tests for 20261118000001_backup_restore.sql
-- Local disposable Postgres only. Run after 00_local_bootstrap.sql and all
-- migrations, in the same psql session as tests 01–05.
-- ==============================================================================

DO $$
DECLARE
    v_current_db TEXT := current_database();
    v_server_ip INET := inet_server_addr();
BEGIN
    IF v_current_db NOT IN ('postgres', 'test_rahardjo', 'pg_test') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Database name "%" bukan nama disposable local test DB!', v_current_db;
    END IF;
    IF v_server_ip IS NOT NULL AND v_server_ip NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terhubung ke host remote (IP: %)! Test destruktif dibatalkan.', v_server_ip;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'vault') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud! DILARANG KERAS menjalankan test di database remote!';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'vault' AND tablename = 'secrets') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud! DILARANG KERAS menjalankan test di database remote!';
    END IF;
END $$;

BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.expect_error(p_sql TEXT, p_code TEXT, p_label TEXT)
RETURNS VOID LANGUAGE plpgsql AS $f$
BEGIN
    BEGIN
        EXECUTE p_sql;
    EXCEPTION WHEN OTHERS THEN
        IF p_code IS NOT NULL AND SQLSTATE <> p_code THEN
            RAISE EXCEPTION '% GAGAL: kode error % (diharapkan %): %', p_label, SQLSTATE, p_code, SQLERRM;
        END IF;
        RAISE NOTICE '% LULUS (%: %)', p_label, SQLSTATE, SQLERRM;
        RETURN;
    END;
    RAISE EXCEPTION '% GAGAL: operasi seharusnya ditolak', p_label;
END;
$f$;

DO $$
DECLARE
    v_admin UUID := 'bbbbbbbb-0000-0000-0000-000000000001';
    v_b1 UUID := 'bbbbbbbb-0000-0000-0000-000000000002';
    v_cat UUID; v_unit_gr UUID; v_unit_kg UUID; v_item UUID; v_vendor UUID; v_loc UUID;
    v_shift UUID; v_report UUID; v_receipt UUID; v_mov UUID; v_exp_cat UUID;
    v_budget_period UUID; v_purchase UUID; v_stocktake UUID;
    v_payload JSONB; v_full JSONB; v_bad JSONB; v_tables2 JSONB; v_summary JSONB;
    v_count INT; v_val NUMERIC;
BEGIN
    -- Seed users (trigger handle_new_user membuat profiles sebagai BARISTA).
    INSERT INTO auth.users (id, email) VALUES
        (v_admin, 't6-admin@test.local'), (v_b1, 't6-b1@test.local');
    UPDATE public.profiles SET role = 'ADMIN' WHERE id = v_admin;

    -- Seed data bisnis minimal (satu baris per tabel yang relevan).
    INSERT INTO public.categories (name) VALUES ('T6 Kategori') RETURNING id INTO v_cat;
    SELECT id INTO v_unit_gr FROM public.units WHERE symbol = 'gr';
    INSERT INTO public.units (name, symbol) VALUES ('Kilogram', 'kg') RETURNING id INTO v_unit_kg;
    INSERT INTO public.vendors (name) VALUES ('T6 Vendor') RETURNING id INTO v_vendor;
    SELECT id INTO v_loc FROM public.storage_locations WHERE code = 'WH_MAIN';
    INSERT INTO public.items (code, name, category_id, base_unit_id, monthly_usage_limit, default_unit_cost)
    VALUES ('T6-01', 'T6 Item', v_cat, v_unit_gr, 1000, 220) RETURNING id INTO v_item;
    INSERT INTO public.item_unit_conversions (item_id, from_unit_id, to_unit_id, multiplier)
    VALUES (v_item, v_unit_kg, v_unit_gr, 1000);
    SELECT id INTO v_shift FROM public.shifts WHERE code = 'SHIFT_1';
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-01-15', v_shift, v_b1, 'DRAFT') RETURNING id INTO v_report;
    INSERT INTO public.goods_receipts (receipt_number, vendor_id, destination_location_id, received_by, status)
    VALUES ('T6-GR-001', v_vendor, v_loc, v_admin, 'DRAFT') RETURNING id INTO v_receipt;
    INSERT INTO public.goods_receipt_lines (receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price)
    VALUES (v_receipt, v_item, 10, v_unit_kg, 1000, 50000);
    -- Stok awal shift otomatis dari saldo BAR_OPS (migrasi 20261121000001): saldo bar 100.
    INSERT INTO public.inventory_movements (movement_number, movement_type, to_location_id, created_by)
    SELECT 'T6-MOV-001', 'OPENING_BALANCE', id, v_admin FROM public.storage_locations WHERE code = 'BAR_OPS' RETURNING id INTO v_mov;
    INSERT INTO public.inventory_movement_lines (movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot)
    VALUES (v_mov, v_item, 100, v_unit_gr, 100, 50);
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, closing_qty)
    VALUES (v_report, v_item, 100, 0, 0, 10, 5, 0, 85);
    INSERT INTO public.shift_transfer_allocations (shift_report_id, movement_id, item_id, allocated_quantity)
    VALUES (v_report, v_mov, v_item, 1);
    INSERT INTO public.shift_revenues (shift_report_id, amount, entered_by)
    VALUES (v_report, 1250000, v_admin);
    INSERT INTO public.stocktakes (location_id, reason, created_by)
    VALUES (v_loc, 'T6 opname', v_admin) RETURNING id INTO v_stocktake;
    INSERT INTO public.stocktake_lines (stocktake_id, item_id, system_qty, counted_qty)
    VALUES (v_stocktake, v_item, 100, 99);
    INSERT INTO public.shift_report_corrections (shift_report_id, reason, corrected_by, before_snapshot, after_snapshot)
    VALUES (v_report, 'T6 koreksi', v_admin, '{}'::jsonb, '{}'::jsonb);
    INSERT INTO public.expense_categories (name) VALUES ('T6 Beban') RETURNING id INTO v_exp_cat;
    INSERT INTO public.expenses (category_id, expense_date, amount, created_by)
    VALUES (v_exp_cat, DATE '2026-01-15', 75000, v_admin);
    INSERT INTO public.budget_periods (period_month, name) VALUES (DATE '2026-01-01', 'T6 Jan') RETURNING id INTO v_budget_period;
    INSERT INTO public.budget_lines (period_id, category_id, planned_amount)
    VALUES (v_budget_period, v_exp_cat, 1000000);
    INSERT INTO public.purchases (vendor_id, purchased_on, created_by)
    VALUES (v_vendor, DATE '2026-01-15', v_admin) RETURNING id INTO v_purchase;
    INSERT INTO public.purchase_lines (purchase_id, item_id, quantity, unit_price)
    VALUES (v_purchase, v_item, 2, 60000);
    INSERT INTO public.payments (purchase_id, paid_on, amount)
    VALUES (v_purchase, DATE '2026-01-16', 120000);

    -- Seed 6 tabel bisnis baru (Fase 1-7 + shift_report_deletions + monthly_incentives).
    INSERT INTO public.shift_report_deletions (
        shift_report_id, report_date, shift_id, incharge_id,
        previous_status, deleted_by, reason, report_snapshot
    ) VALUES (
        gen_random_uuid(), DATE '2026-01-14', v_shift, v_b1,
        'DRAFT', v_admin, 'T6 hapus', '{}'::jsonb
    );
    INSERT INTO public.monthly_purchases (
        period_month, item_id, planned_qty, unit_price, cost, actual_qty, created_by
    ) VALUES (
        DATE '2026-01-01', v_item, 10, 50000, 480000, 10, v_admin
    );
    INSERT INTO public.warehouse_stocks (
        period_month, item_id, opening_stock, stock_out, unit_price, created_by
    ) VALUES (
        DATE '2026-01-01', v_item, 20, 5, 50000, v_admin
    );
    -- Insert ke daily_financial_recaps otomatis menyinkronkan monthly_revenues & expenses REKAP.
    INSERT INTO public.daily_financial_recaps (
        entry_date, omzet_moka, tax, gofood, shopee_food, saldo_cash,
        expense_listrik_air, expense_sewa, created_by
    ) VALUES (
        DATE '2026-02-10', 1000000, 100000, 200000, 50000, 500000,
        150000, 300000, v_admin
    );
    INSERT INTO public.monthly_incentives (
        period_month, amount, notes, created_by
    ) VALUES (
        DATE '2026-02-01', 250000, 'T6 insentif', v_admin
    );

    -- B1: BARISTA tidak boleh export backup.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    PERFORM pg_temp.expect_error('SELECT public.export_backup_data()', '42501', 'B1 (BARISTA export ditolak)');
    RESET ROLE;

    -- B2: ADMIN export mengembalikan SEMUA 33 tabel, termasuk kolom biaya.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT public.export_backup_data() INTO v_payload;
    RESET ROLE;

    SELECT count(*) INTO v_count FROM jsonb_object_keys(v_payload);
    IF v_count <> 33 THEN
        RAISE EXCEPTION 'B2 GAGAL: export hanya memuat % tabel (harus 33)', v_count;
    END IF;
    IF jsonb_array_length(v_payload->'items') <> 1 THEN
        RAISE EXCEPTION 'B2 GAGAL: export items bukan 1 baris';
    END IF;
    IF (v_payload->'items'->0->>'default_unit_cost')::numeric IS DISTINCT FROM 220 THEN
        RAISE EXCEPTION 'B2 GAGAL: export tidak memuat default_unit_cost (biaya hilang dari backup)';
    END IF;
    IF jsonb_array_length(v_payload->'inventory_movement_lines') <> 1 THEN
        RAISE EXCEPTION 'B2 GAGAL: export inventory_movement_lines bukan 1 baris';
    END IF;
    IF (v_payload->'inventory_movement_lines'->0->>'unit_cost_snapshot')::numeric IS DISTINCT FROM 50 THEN
        RAISE EXCEPTION 'B2 GAGAL: export tidak memuat unit_cost_snapshot';
    END IF;
    IF jsonb_array_length(v_payload->'application_settings') <> 2 THEN
        RAISE EXCEPTION 'B2 GAGAL: export application_settings bukan 2 baris';
    END IF;
    IF jsonb_array_length(v_payload->'daily_financial_recaps') <> 1
       OR jsonb_array_length(v_payload->'monthly_revenues') <> 1
       OR jsonb_array_length(v_payload->'monthly_purchases') <> 1
       OR jsonb_array_length(v_payload->'warehouse_stocks') <> 1
       OR jsonb_array_length(v_payload->'monthly_incentives') <> 1
       OR jsonb_array_length(v_payload->'shift_report_deletions') <> 1 THEN
        RAISE EXCEPTION 'B2 GAGAL: 6 tabel bisnis baru tidak lengkap dalam export';
    END IF;
    SELECT count(*) INTO v_count FROM public.backup_logs WHERE action = 'backup' AND status = 'success';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'B2 GAGAL: backup_logs tidak mencatat export (baris: %)', v_count;
    END IF;
    RAISE NOTICE 'B2 LULUS: ADMIN export 33 tabel lengkap + biaya + backup_logs tercatat';

    -- B3: Restore round-trip — hapus 1 baris + tambah 1 baris sampah, lalu pulihkan.
    DELETE FROM public.expenses;
    DELETE FROM public.monthly_incentives;
    INSERT INTO public.categories (name) VALUES ('T6 JUNK');
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    v_full := jsonb_build_object('metadata', jsonb_build_object('version', '1.0'), 'tables', v_payload);
    SELECT public.restore_backup(v_full) INTO v_summary;
    RESET ROLE;

    IF (v_summary->>'total_restored')::int <= 0 THEN
        RAISE EXCEPTION 'B3 GAGAL: ringkasan restore kosong';
    END IF;
    -- 1 baris manual (2026-01-15) + 2 baris REKAP (Listrik/Air + Sewa 2026-02) = 3 baris
    SELECT count(*) INTO v_count FROM public.expenses;
    IF v_count <> 3 THEN
        RAISE EXCEPTION 'B3 GAGAL: expenses tidak kembali setelah restore (baris: %, harus 3)', v_count;
    END IF;
    SELECT count(*) INTO v_count FROM public.monthly_incentives WHERE amount = 250000;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'B3 GAGAL: monthly_incentives tidak kembali setelah restore';
    END IF;
    SELECT nett_income INTO v_val FROM public.monthly_revenues WHERE period_month = DATE '2026-02-01';
    IF v_val IS DISTINCT FROM 1150000 THEN
        RAISE EXCEPTION 'B3 GAGAL: generated monthly_revenues.nett_income salah (%).', v_val;
    END IF;
    SELECT total_price INTO v_val FROM public.monthly_purchases WHERE period_month = DATE '2026-01-01';
    IF v_val IS DISTINCT FROM 500000 THEN
        RAISE EXCEPTION 'B3 GAGAL: generated monthly_purchases.total_price salah (%).', v_val;
    END IF;
    SELECT total_pengeluaran INTO v_val FROM public.daily_financial_recaps WHERE entry_date = DATE '2026-02-10';
    IF v_val IS DISTINCT FROM 450000 THEN
        RAISE EXCEPTION 'B3 GAGAL: generated daily_financial_recaps.total_pengeluaran salah (%).', v_val;
    END IF;
    SELECT count(*) INTO v_count FROM public.categories WHERE name = 'T6 JUNK';
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'B3 GAGAL: kategori sampah masih ada setelah restore';
    END IF;
    SELECT count(*) INTO v_count FROM public.categories WHERE name = 'T6 Kategori';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'B3 GAGAL: kategori asli hilang setelah restore';
    END IF;
    SELECT base_quantity INTO v_val FROM public.goods_receipt_lines WHERE receipt_id = v_receipt;
    IF v_val IS DISTINCT FROM 10000 THEN
        RAISE EXCEPTION 'B3 GAGAL: kolom generated base_quantity tidak terhitung ulang (%).', v_val;
    END IF;
    SELECT subtotal INTO v_val FROM public.goods_receipt_lines WHERE receipt_id = v_receipt;
    IF v_val IS DISTINCT FROM 500000 THEN
        RAISE EXCEPTION 'B3 GAGAL: kolom generated subtotal tidak terhitung ulang (%).', v_val;
    END IF;
    SELECT closing_calculated INTO v_val FROM public.shift_report_lines WHERE shift_report_id = v_report;
    IF v_val IS DISTINCT FROM 85 THEN
        RAISE EXCEPTION 'B3 GAGAL: kolom generated closing_calculated tidak terhitung ulang (%).', v_val;
    END IF;
    SELECT line_total INTO v_val FROM public.purchase_lines WHERE purchase_id = v_purchase;
    IF v_val IS DISTINCT FROM 120000 THEN
        RAISE EXCEPTION 'B3 GAGAL: kolom generated line_total tidak terhitung ulang (%).', v_val;
    END IF;
    SELECT count(*) INTO v_count FROM public.backup_logs WHERE action = 'restore' AND status = 'success';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'B3 GAGAL: backup_logs tidak mencatat restore (baris: %)', v_count;
    END IF;
    RAISE NOTICE 'B3 LULUS: restore round-trip + kolom generated terhitung ulang + tercatat di backup_logs';

    -- B4: Restore versi salah ditolak dan data tidak berubah.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    v_bad := jsonb_build_object('metadata', jsonb_build_object('version', '2.0'), 'tables', v_payload);
    PERFORM pg_temp.expect_error(format('SELECT public.restore_backup(%L::jsonb)', v_bad), '22023', 'B4 (versi salah ditolak)');
    RESET ROLE;
    SELECT count(*) INTO v_count FROM public.expenses;
    IF v_count <> 3 THEN
        RAISE EXCEPTION 'B4 GAGAL: data berubah padahal restore ditolak (baris: %)', v_count;
    END IF;
    RAISE NOTICE 'B4 LULUS: versi salah ditolak, data utuh';

    -- B5: Restore dengan satu tabel hilang ditolak.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    v_bad := jsonb_build_object('metadata', jsonb_build_object('version', '1.0'), 'tables', v_payload - 'payments');
    PERFORM pg_temp.expect_error(format('SELECT public.restore_backup(%L::jsonb)', v_bad), '22023', 'B5 (tabel hilang ditolak)');
    RESET ROLE;
    RAISE NOTICE 'B5 LULUS: payload tidak lengkap ditolak';

    -- B6: Restore dengan tabel tidak dikenal ditolak.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    v_bad := jsonb_build_object('metadata', jsonb_build_object('version', '1.0'), 'tables', v_payload || jsonb_build_object('tabel_asing', '[]'::jsonb));
    PERFORM pg_temp.expect_error(format('SELECT public.restore_backup(%L::jsonb)', v_bad), '22023', 'B6 (tabel asing ditolak)');
    RESET ROLE;
    RAISE NOTICE 'B6 LULUS: tabel tidak dikenal ditolak';

    -- B7: BARISTA tidak boleh restore.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    PERFORM pg_temp.expect_error(format('SELECT public.restore_backup(%L::jsonb)', v_full), '42501', 'B7 (BARISTA restore ditolak)');
    RESET ROLE;
    RAISE NOTICE 'B7 LULUS: BARISTA restore ditolak';

    -- B8: Baris yang merujuk auth.users yang sudah tidak ada dilewati (bukan gagal).
    v_tables2 := jsonb_set(v_payload, '{profiles}',
        (v_payload->'profiles') || jsonb_build_object(
            'id', 'cccccccc-0000-0000-0000-000000000099',
            'full_name', 'Hantu', 'role', 'BARISTA', 'is_active', true,
            'created_at', '2026-01-01T00:00:00Z', 'updated_at', '2026-01-01T00:00:00Z'
        ));
    v_full := jsonb_build_object('metadata', jsonb_build_object('version', '1.0'), 'tables', v_tables2);
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT public.restore_backup(v_full) INTO v_summary;
    RESET ROLE;
    IF (v_summary->'skipped'->>'profiles')::int IS DISTINCT FROM 1 THEN
        RAISE EXCEPTION 'B8 GAGAL: skipped.profiles bukan 1 (ringkasan: %)', v_summary;
    END IF;
    SELECT count(*) INTO v_count FROM public.profiles WHERE full_name = 'Hantu';
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'B8 GAGAL: profil hantu ikut ter-restore';
    END IF;
    RAISE NOTICE 'B8 LULUS: baris auth.users hilang dilewati + tercatat di ringkasan';

    -- B9: backup_logs hanya bisa dibaca ADMIN.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    SELECT count(*) INTO v_count FROM public.backup_logs;
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'B9 GAGAL: BARISTA dapat membaca backup_logs (% baris)', v_count;
    END IF;
    RESET ROLE;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT count(*) INTO v_count FROM public.backup_logs;
    IF v_count < 3 THEN
        RAISE EXCEPTION 'B9 GAGAL: ADMIN hanya melihat % baris backup_logs (harus >= 3)', v_count;
    END IF;
    RESET ROLE;
    RAISE NOTICE 'B9 LULUS: backup_logs ADMIN-only';

    -- B10 (G3): query audit log dengan kolom yang diizinkan lolos; kolom biaya tetap tersembunyi.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT count(*) INTO v_count FROM (
        SELECT m.id, l.id AS line_id, l.item_id, l.quantity, l.unit_id, l.base_quantity
        FROM public.inventory_movements m
        LEFT JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    ) s;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'B10 GAGAL: query audit log tanpa unit_cost_snapshot mengembalikan % baris (harus 1)', v_count;
    END IF;
    PERFORM pg_temp.expect_error(
        'SELECT unit_cost_snapshot FROM public.inventory_movement_lines',
        '42501', 'B10b (kolom biaya tetap tersembunyi dari authenticated)');
    RESET ROLE;
    RAISE NOTICE 'B10 LULUS: query audit log (tanpa unit_cost_snapshot) jalan; kolom biaya tetap terkunci';

    -- B11: Guard last-admin — restore yang menghapus semua ADMIN aktif ditolak (22023) & atomik rollback.
    v_tables2 := jsonb_set(v_payload, '{profiles}',
        (
            SELECT COALESCE(jsonb_agg(p), '[]'::jsonb)
            FROM jsonb_array_elements(v_payload->'profiles') p
            WHERE p->>'role' <> 'ADMIN'
        ));
    v_bad := jsonb_build_object('metadata', jsonb_build_object('version', '1.0'), 'tables', v_tables2);
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    PERFORM pg_temp.expect_error(
        format('SELECT public.restore_backup(%L::jsonb)', v_bad),
        '22023', 'B11 (restore tanpa ADMIN aktif ditolak)');
    RESET ROLE;
    SELECT count(*) INTO v_count FROM public.profiles WHERE role = 'ADMIN' AND is_active = true;
    IF v_count < 1 THEN
        RAISE EXCEPTION 'B11 GAGAL: ADMIN aktif hilang padahal restore ditolak';
    END IF;
    RAISE NOTICE 'B11 LULUS: guard minimal 1 ADMIN aktif menjaga database tetap utuh';

    RAISE NOTICE 'HASIL AKHIR 06: SEMUA UJI BACKUP & RESTORE LULUS';
END $$;

ROLLBACK;
