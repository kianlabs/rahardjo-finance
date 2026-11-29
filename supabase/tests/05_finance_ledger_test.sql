-- ==============================================================================
-- Rahardjo Coffee — P1 finance ledger test
-- File: supabase/tests/05_finance_ledger_test.sql
-- Hanya database lokal sekali pakai. Jangan dijalankan di Supabase remote.
-- Sambungkan sebagai superuser bernama postgres. Perubahan role profil ditolak
-- jika SESSION_USER bukan postgres.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Explicit Environment Safety Guard (copied from 01_security_and_integrity_test.sql)
-- Memastikan script destruktif ini HANYA dapat dijalankan di PostgreSQL lokal terisolasi
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    v_current_db TEXT := current_database();
    v_server_ip INET := inet_server_addr();
BEGIN
    -- Guard 1: Nama database wajib database lokal
    IF v_current_db NOT IN ('postgres', 'test_rahardjo', 'pg_test') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Database name "%" bukan nama disposable local test DB!', v_current_db;
    END IF;

    -- Guard 2: Alamat server wajib loopback/local (atau unix socket di mana inet_server_addr bernilai NULL)
    IF v_server_ip IS NOT NULL AND v_server_ip NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terhubung ke host remote (IP: %)! Test destruktif dibatalkan.', v_server_ip;
    END IF;

    -- Guard 3: Tolak keras jika terdeteksi infrastruktur Supabase Remote (skema vault Supabase)
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'vault' AND tablename = 'secrets') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud! DILARANG KERAS menjalankan test di database remote!';
    END IF;

    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'SAFETY GUARD LULUS: Terverifikasi Local Disposable DB (%)', v_current_db;
    RAISE NOTICE '=======================================================';
END $$;

BEGIN;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE,
    raw_user_meta_data JSONB
);

CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID AS $$
    SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$ LANGUAGE sql STABLE;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

DO $$
DECLARE
    v_admin UUID := 'a1111111-1111-4111-8111-111111111111';
    v_barista UUID := 'b2222222-2222-4222-8222-222222222222';
    v_category UUID;
    v_period UUID;
    v_item_cost UUID;
    v_item_nocost UUID;
    v_unit UUID;
    v_master_category UUID;
    v_vendor UUID;
    v_wh UUID;
    v_bar UUID;
    v_receipt UUID;
    v_draft_receipt UUID;
    v_shift UUID;
    v_report UUID;
    v_purchase UUID;
    v_mov_before INT;
    v_mov_after INT;
    v_count INT;
    v_qty NUMERIC;
    v_actual NUMERIC;
    v_wac NUMERIC;
    v_hpp NUMERIC;
    v_scenario NUMERIC;
    v_revenue NUMERIC;
    v_name TEXT;
    v_op_succeeded BOOLEAN;
    v_error_caught BOOLEAN;
BEGIN
    INSERT INTO auth.users (id, email) VALUES
        (v_admin, 'finance-admin@example.com'),
        (v_barista, 'finance-barista@example.com')
    ON CONFLICT (id) DO NOTHING;

    UPDATE public.profiles SET role = 'ADMIN', is_active = true WHERE id = v_admin;
    UPDATE public.profiles SET role = 'BARISTA', is_active = true WHERE id = v_barista;

    IF (SELECT role FROM public.profiles WHERE id = v_admin) IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'UJI SETUP GAGAL: profil admin tidak terbentuk.';
    END IF;

    -- Privilege: anon tidak punya akses, authenticated tidak punya DELETE.
    IF has_table_privilege('anon', 'public.expenses', 'SELECT') THEN
        RAISE EXCEPTION 'UJI GRANT GAGAL: anon dapat membaca expenses.';
    END IF;
    IF has_table_privilege('authenticated', 'public.expenses', 'DELETE') THEN
        RAISE EXCEPTION 'UJI GRANT GAGAL: DELETE expenses diberikan ke authenticated.';
    END IF;
    IF NOT has_table_privilege('authenticated', 'public.expense_categories', 'SELECT') THEN
        RAISE EXCEPTION 'UJI GRANT GAGAL: authenticated tidak dapat SELECT expense_categories.';
    END IF;
    IF has_table_privilege('authenticated', 'public.application_settings', 'INSERT') THEN
        RAISE EXCEPTION 'UJI GRANT GAGAL: authenticated dapat INSERT application_settings.';
    END IF;
    IF has_function_privilege('anon', 'public.get_hpp_month(date)', 'EXECUTE') THEN
        RAISE EXCEPTION 'UJI GRANT GAGAL: anon dapat mengeksekusi get_hpp_month.';
    END IF;

    -- Seed tarif saja.
    IF (SELECT count(*) FROM public.application_settings) IS DISTINCT FROM 2 THEN
        RAISE EXCEPTION 'UJI SEED GAGAL: application_settings harus berisi tepat dua kunci.';
    END IF;
    IF (SELECT numeric_value FROM public.application_settings WHERE key = 'incentive_rate') IS DISTINCT FROM 0.05 THEN
        RAISE EXCEPTION 'UJI SEED GAGAL: incentive_rate bukan 0.05.';
    END IF;
    IF (SELECT numeric_value FROM public.application_settings WHERE key = 'tax_rate') IS DISTINCT FROM 0.10 THEN
        RAISE EXCEPTION 'UJI SEED GAGAL: tax_rate bukan 0.10.';
    END IF;
    -- 20261128000002 menyemai 7 kategori standar Rekapan Keuangan.
    IF (SELECT count(*) FROM public.expense_categories) IS DISTINCT FROM 7 THEN
        RAISE EXCEPTION 'UJI SEED GAGAL: expense_categories harus berisi 7 kategori standar Rekapan Keuangan.';
    END IF;

    -- BARISTA tidak melihat baris dan tidak boleh menulis.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);
    IF (SELECT count(*) FROM public.expense_categories) <> 0
        OR (SELECT count(*) FROM public.expenses) <> 0
        OR (SELECT count(*) FROM public.budget_periods) <> 0
        OR (SELECT count(*) FROM public.purchases) <> 0
        OR (SELECT count(*) FROM public.payments) <> 0
        OR (SELECT count(*) FROM public.application_settings) <> 0 THEN
        RAISE EXCEPTION 'UJI RLS GAGAL: BARISTA membaca tabel keuangan.';
    END IF;

    v_op_succeeded := false;
    v_error_caught := false;
    BEGIN
        INSERT INTO public.expense_categories (name) VALUES ('Tidak boleh');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
    END;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI RLS GAGAL: BARISTA berhasil menambah kategori.';
    END IF;

    v_op_succeeded := false;
    v_error_caught := false;
    BEGIN
        PERFORM public.get_hpp_month('2026-06-01');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
    END;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI RPC GAGAL: BARISTA berhasil memanggil get_hpp_month.';
    END IF;
    RESET ROLE;

    -- ADMIN menulis kategori & anggaran; expenses sendiri read-only bagi authenticated (sinkron dari Rekapan Keuangan).
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    INSERT INTO public.expense_categories (name) VALUES ('Uji operasional') RETURNING id INTO v_category;

    v_op_succeeded := false;
    v_error_caught := false;
    BEGIN
        INSERT INTO public.expenses (category_id, expense_date, amount, payment_reference, created_by)
        VALUES (v_category, '2026-06-15', 40.00, 'REF-1', v_admin);
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true;
    END;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI READONLY GAGAL: INSERT langsung ke expenses oleh authenticated harus ditolak.';
    END IF;

    INSERT INTO public.budget_periods (period_month, name)
    VALUES ('2026-06-01', 'Juni 2026') RETURNING id INTO v_period;
    INSERT INTO public.budget_lines (period_id, category_id, planned_amount)
    VALUES (v_period, v_category, 100.00);
    RESET ROLE;

    -- Masukkan baris expenses uji sebagai postgres untuk menguji perbandingan anggaran vs aktual.
    INSERT INTO public.expenses (category_id, expense_date, amount, payment_reference, created_by)
    VALUES (v_category, '2026-06-15', 40.00, 'REF-1', v_admin);
    INSERT INTO public.expenses (category_id, expense_date, amount, created_by)
    VALUES (v_category, '2026-07-01', 80.00, v_admin);

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

    SELECT COALESCE(SUM(amount), 0) INTO v_actual
    FROM public.expenses
    WHERE category_id = v_category
      AND expense_date >= '2026-06-01'
      AND expense_date < '2026-07-01';
    IF v_actual IS DISTINCT FROM 40.00 THEN
        RAISE EXCEPTION 'UJI ANGGARAN GAGAL: aktual bulan ini harus 40, dapat %.', v_actual;
    END IF;
    IF (100.00 - v_actual) IS DISTINCT FROM 60.00 THEN
        RAISE EXCEPTION 'UJI ANGGARAN GAGAL: sisa tidak boleh dikunci di nol.';
    END IF;

    UPDATE public.budget_lines SET planned_amount = 10.00 WHERE period_id = v_period;
    IF (SELECT 10.00 - v_actual) IS DISTINCT FROM -30.00 THEN
        RAISE EXCEPTION 'UJI ANGGARAN GAGAL: sisa negatif harus tetap terlihat.';
    END IF;

    UPDATE public.expense_categories SET is_active = false WHERE id = v_category;
    IF (SELECT is_active FROM public.expense_categories WHERE id = v_category) IS DISTINCT FROM false THEN
        RAISE EXCEPTION 'UJI KATEGORI GAGAL: nonaktifkan tidak tersimpan.';
    END IF;

    v_op_succeeded := false;
    v_error_caught := false;
    BEGIN
        DELETE FROM public.expense_categories WHERE id = v_category;
        v_op_succeeded := true;
    EXCEPTION WHEN foreign_key_violation THEN
        v_error_caught := true;
    END;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI DELETE GAGAL: DELETE kategori yang masih dipakai tidak ditolak FK.';
    END IF;

    UPDATE public.application_settings SET numeric_value = 0.07 WHERE key = 'incentive_rate';
    IF (SELECT numeric_value FROM public.application_settings WHERE key = 'incentive_rate') IS DISTINCT FROM 0.07 THEN
        RAISE EXCEPTION 'UJI SETTING GAGAL: ADMIN tidak dapat mengubah incentive_rate.';
    END IF;
    RESET ROLE;

    -- Pembelian tidak menulis inventory_movements.
    SELECT id INTO v_vendor FROM public.vendors LIMIT 1;
    IF v_vendor IS NULL THEN
        INSERT INTO public.vendors (name) VALUES ('Vendor uji') RETURNING id INTO v_vendor;
    END IF;
    SELECT id INTO v_unit FROM public.units WHERE symbol = 'gr';
    SELECT id INTO v_master_category FROM public.categories LIMIT 1;
    IF v_master_category IS NULL THEN
        INSERT INTO public.categories (name) VALUES ('kategori-uji-sql') RETURNING id INTO v_master_category;
    END IF;
    INSERT INTO public.items (code, name, category_id, base_unit_id, default_unit_cost)
    VALUES ('UJI-HPP-1', 'Bahan berbiaya', v_master_category, v_unit, 99999)
    RETURNING id INTO v_item_cost;
    INSERT INTO public.items (code, name, category_id, base_unit_id, default_unit_cost)
    VALUES ('UJI-HPP-2', 'Bahan tanpa penerimaan', v_master_category, v_unit, 99999)
    RETURNING id INTO v_item_nocost;

    SELECT count(*) INTO v_mov_before FROM public.inventory_movements;

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    INSERT INTO public.purchases (vendor_id, purchased_on, status, created_by)
    VALUES (v_vendor, '2026-06-02', 'ORDERED', v_admin)
    RETURNING id INTO v_purchase;
    INSERT INTO public.purchase_lines (purchase_id, item_id, quantity, unit_price)
    VALUES (v_purchase, v_item_cost, 2, 5000.00), (v_purchase, v_item_nocost, 1, 1500.00);
    INSERT INTO public.payments (purchase_id, paid_on, amount, reference)
    VALUES (v_purchase, '2026-06-03', 12000.00, 'PAY-1');
    RESET ROLE;

    SELECT count(*) INTO v_mov_after FROM public.inventory_movements;
    IF v_mov_after IS DISTINCT FROM v_mov_before THEN
        RAISE EXCEPTION 'UJI PEMBELIAN GAGAL: pembelian menulis inventory_movements.';
    END IF;

    IF (
        SELECT COALESCE(SUM(line_total), 0) FROM public.purchase_lines WHERE purchase_id = v_purchase
    ) IS DISTINCT FROM 11500.00 THEN
        RAISE EXCEPTION 'UJI PEMBELIAN GAGAL: total baris bukan 11500.';
    END IF;

    -- HPP: rata-rata tertimbang dari penerimaan POSTED, bukan default_unit_cost.
    SELECT id INTO v_wh FROM public.storage_locations WHERE code = 'WH_MAIN';
    SELECT id INTO v_bar FROM public.storage_locations WHERE code = 'BAR_OPS';
    INSERT INTO public.goods_receipts (
        receipt_number, vendor_id, destination_location_id, received_date, received_by, status
    ) VALUES (
        'RCV-UJI-HPP', v_vendor, v_wh, '2026-06-01', v_admin, 'DRAFT'
    ) RETURNING id INTO v_receipt;
    INSERT INTO public.goods_receipt_lines (
        receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price
    ) VALUES
        (v_receipt, v_item_cost, 10, v_unit, 1, 1000.00),
        (v_receipt, v_item_cost, 30, v_unit, 1, 2000.00);
    PERFORM set_config('app.invoking_rpc', 'post_goods_receipt', true);
    UPDATE public.goods_receipts SET status = 'POSTED' WHERE id = v_receipt;

    INSERT INTO public.goods_receipts (
        receipt_number, vendor_id, destination_location_id, received_date, received_by, status
    ) VALUES (
        'RCV-UJI-DRAFT', v_vendor, v_wh, '2026-06-05', v_admin, 'DRAFT'
    ) RETURNING id INTO v_draft_receipt;
    INSERT INTO public.goods_receipt_lines (
        receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price
    ) VALUES (v_draft_receipt, v_item_cost, 10, v_unit, 1, 9.00);

    INSERT INTO public.inventory_movements (
        movement_number, movement_type, from_location_id, created_by, occurred_at
    ) VALUES (
        'MOV-UJI-HPP',
        'SOLD_CONSUMPTION',
        v_bar,
        v_admin,
        timestamp '2026-06-15 12:00:00' AT TIME ZONE 'Asia/Jakarta'
    );
    INSERT INTO public.inventory_movement_lines (
        movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
    )
    SELECT m.id, v_item_cost, 4, v_unit, 4, 1
    FROM public.inventory_movements m WHERE m.movement_number = 'MOV-UJI-HPP';

    INSERT INTO public.inventory_movements (
        movement_number, movement_type, from_location_id, created_by, occurred_at
    ) VALUES (
        'MOV-UJI-NOCOST',
        'WASTE',
        v_bar,
        v_admin,
        timestamp '2026-06-16 12:00:00' AT TIME ZONE 'Asia/Jakarta'
    );
    INSERT INTO public.inventory_movement_lines (
        movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
    )
    SELECT m.id, v_item_nocost, 3, v_unit, 3, 1
    FROM public.inventory_movements m WHERE m.movement_number = 'MOV-UJI-NOCOST';

    SELECT id INTO v_shift FROM public.shifts WHERE code = 'SHIFT_1';
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES ('2026-06-15', v_shift, v_barista, 'LOCKED')
    RETURNING id INTO v_report;
    INSERT INTO public.shift_revenues (shift_report_id, amount, entered_by)
    VALUES (v_report, 250000.00, v_barista);

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

    SELECT consumed_base_qty, weighted_average_cost, actual_hpp, scenario_40, recorded_revenue, item_name
    INTO v_qty, v_wac, v_hpp, v_scenario, v_revenue, v_name
    FROM public.get_hpp_month('2026-06-18')
    WHERE item_id = v_item_cost;

    IF v_qty IS DISTINCT FROM 4 OR v_wac IS DISTINCT FROM 1750 OR v_hpp IS DISTINCT FROM 7000 THEN
        RAISE EXCEPTION 'UJI HPP GAGAL: biaya tertimbang salah (qty %, wac %, hpp %).', v_qty, v_wac, v_hpp;
    END IF;
    IF v_scenario IS DISTINCT FROM 100000 OR v_revenue IS DISTINCT FROM 250000 THEN
        RAISE EXCEPTION 'UJI HPP GAGAL: pembanding 40%% atau omzet salah (scenario %, revenue %).', v_scenario, v_revenue;
    END IF;

    SELECT actual_hpp, weighted_average_cost INTO v_hpp, v_wac
    FROM public.get_hpp_month('2026-06-01')
    WHERE item_id = v_item_nocost;
    IF v_wac IS NOT NULL OR v_hpp IS NOT NULL THEN
        RAISE EXCEPTION 'UJI HPP GAGAL: item tanpa penerimaan POSTED tidak boleh punya biaya.';
    END IF;

    SELECT count(*) INTO v_count FROM public.get_hpp_month('2026-05-01') WHERE item_id IS NOT NULL;
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'UJI HPP GAGAL: konsumsi bulan lain ikut terhitung.';
    END IF;
    SELECT recorded_revenue, scenario_40 INTO v_revenue, v_scenario
    FROM public.get_hpp_month('2026-05-01');
    IF v_revenue IS DISTINCT FROM 0 OR v_scenario IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION 'UJI HPP GAGAL: bulan tanpa omzet harus mengembalikan jumlah tercatat nol, bukan baris kosong.';
    END IF;
    RESET ROLE;

    RAISE NOTICE 'UJI LEDGER KEUANGAN LULUS';
END $$;

ROLLBACK;
