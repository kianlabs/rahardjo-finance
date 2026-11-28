-- ==============================================================================
-- Rahardjo Coffee — Delete Shift Report Boundary & RLS / Deactivated User Guard
-- File: supabase/tests/11_delete_shift_and_rls_test.sql
-- Hanya database lokal sekali pakai. Jangan dijalankan di Supabase remote.
-- ==============================================================================
DO $$
BEGIN
    IF current_database() NOT IN ('postgres', 'test_rahardjo', 'pg_test') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Database name "%" bukan disposable local test DB!', current_database();
    END IF;
    IF inet_server_addr() IS NOT NULL AND inet_server_addr() NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terhubung ke host remote!';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'vault' AND tablename = 'secrets') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud!';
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
    v_admin UUID := 'd1100000-0000-4000-8000-000000000001';
    v_barista UUID := 'd1100000-0000-4000-8000-000000000002';
    v_inactive UUID := 'd1100000-0000-4000-8000-000000000003';
    v_cat UUID;
    v_unit UUID;
    v_item UUID;
    v_bar UUID;
    v_shift1 UUID;
    v_shift2 UUID;
    v_draft_id UUID;
    v_sub_no_rev UUID;
    v_sub_with_rev UUID;
    v_res JSONB;
    v_stock NUMERIC;
    v_count INT;
BEGIN
    INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
        (v_admin, 't11-admin@test.local', '{"full_name":"T11 Admin"}'),
        (v_barista, 't11-barista@test.local', '{"full_name":"T11 Barista"}'),
        (v_inactive, 't11-inactive@test.local', '{"full_name":"T11 Nonaktif"}');
    UPDATE public.profiles SET role = 'ADMIN', is_active = true WHERE id = v_admin;
    UPDATE public.profiles SET role = 'BARISTA', is_active = true WHERE id = v_barista;
    UPDATE public.profiles SET role = 'BARISTA', is_active = false WHERE id = v_inactive;

    INSERT INTO public.categories (name) VALUES ('T11 Kategori') RETURNING id INTO v_cat;
    SELECT id INTO v_unit FROM public.units WHERE symbol = 'gr';
    INSERT INTO public.items (code, name, category_id, base_unit_id, monthly_usage_limit)
    VALUES ('T11-01', 'T11 Kopi', v_cat, v_unit, 1000) RETURNING id INTO v_item;
    SELECT id INTO v_bar FROM public.storage_locations WHERE code = 'BAR_OPS';
    SELECT id INTO v_shift1 FROM public.shifts WHERE code = 'SHIFT_1';
    SELECT id INTO v_shift2 FROM public.shifts WHERE code = 'SHIFT_2';

    -- Stok awal BAR_OPS = 500
    INSERT INTO public.inventory_movements (movement_number, movement_type, to_location_id, reference_type, created_by)
    VALUES ('MOV-T11-OPEN', 'OPENING_BALANCE', v_bar, 'MANUAL_ADJUSTMENT', v_admin);
    INSERT INTO public.inventory_movement_lines (movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot)
    SELECT id, v_item, 500, v_unit, 500, 100 FROM public.inventory_movements WHERE movement_number = 'MOV-T11-OPEN';

    -- Seed 5 tabel keuangan baru sebagai ADMIN (postgres)
    INSERT INTO public.daily_financial_recaps (entry_date, omzet_moka, created_by)
    VALUES (DATE '2026-07-10', 1000000, v_admin);
    INSERT INTO public.monthly_purchases (period_month, item_id, planned_qty, unit_price, cost, actual_qty, created_by)
    VALUES (DATE '2026-07-01', v_item, 5, 10000, 50000, 5, v_admin);
    INSERT INTO public.warehouse_stocks (period_month, item_id, opening_stock, stock_out, created_by)
    VALUES (DATE '2026-07-01', v_item, 10, 2, v_admin);
    INSERT INTO public.monthly_incentives (period_month, amount, created_by)
    VALUES (DATE '2026-07-01', 100000, v_admin);

    -- =========================================================================
    -- 1. delete_shift_report boundary (H-3)
    -- =========================================================================
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);

    -- 1a. BARISTA hapus DRAFT miliknya sendiri -> diizinkan, tanpa field revenue_removed.
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-07-15', v_shift1, v_barista, 'DRAFT') RETURNING id INTO v_draft_id;
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, sold_qty, closing_qty)
    VALUES (v_draft_id, v_item, 500, 10, 490);

    SELECT public.delete_shift_report(v_draft_id, 'Salah buat draft') INTO v_res;
    IF (v_res->>'success')::boolean IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'D1a GAGAL: BARISTA gagal hapus DRAFT sendiri';
    END IF;
    IF v_res ? 'revenue_removed' THEN
        RAISE EXCEPTION 'D1a GAGAL: field revenue_removed bocor ke BARISTA (%)', v_res;
    END IF;
    RAISE NOTICE 'D1a LULUS: BARISTA hapus DRAFT sendiri tanpa kebocoran revenue_removed';

    -- 1b. BARISTA hapus SUBMITTED tanpa omzet -> diizinkan + stok dibalik.
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-07-15', v_shift1, v_barista, 'DRAFT') RETURNING id INTO v_sub_no_rev;
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, sold_qty, closing_qty)
    VALUES (v_sub_no_rev, v_item, 500, 40, 460);
    PERFORM public.submit_shift_report(v_sub_no_rev);

    SELECT public.delete_shift_report(v_sub_no_rev, 'Salah input jumlah') INTO v_res;
    IF (v_res->>'success')::boolean IS DISTINCT FROM true OR v_res ? 'revenue_removed' THEN
        RAISE EXCEPTION 'D1b GAGAL: respons tidak sesuai (%)', v_res;
    END IF;
    RESET ROLE;
    SELECT stock_on_hand INTO v_stock FROM public.v_stock_balances WHERE item_id = v_item AND location_id = v_bar;
    IF v_stock <> 500 THEN
        RAISE EXCEPTION 'D1b GAGAL: stok bar tidak kembali ke 500 (dapat %)', v_stock;
    END IF;
    RAISE NOTICE 'D1b LULUS: BARISTA hapus SUBMITTED tanpa omzet + stok kembali 500';

    -- 1c. BARISTA ditolak menghapus SUBMITTED yang sudah punya shift_revenues (42501).
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-07-15', v_shift1, v_barista, 'DRAFT') RETURNING id INTO v_sub_with_rev;
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, sold_qty, closing_qty)
    VALUES (v_sub_with_rev, v_item, 500, 30, 470);
    PERFORM public.set_shift_revenue(v_sub_with_rev, 250000);
    PERFORM public.submit_shift_report(v_sub_with_rev);

    PERFORM pg_temp.expect_error(
        format('SELECT public.delete_shift_report(%L, %L)', v_sub_with_rev, 'Coba hapus omzet'),
        '42501',
        'D1c (BARISTA dilarang hapus SUBMITTED yang punya omzet)'
    );

    -- 1d. ADMIN boleh menghapus SUBMITTED yang punya omzet + menerima revenue_removed = true.
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT public.delete_shift_report(v_sub_with_rev, 'Hapus oleh admin') INTO v_res;
    IF (v_res->>'revenue_removed')::boolean IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'D1d GAGAL: ADMIN seharusnya mendapat revenue_removed=true (%)', v_res;
    END IF;
    RESET ROLE;
    SELECT stock_on_hand INTO v_stock FROM public.v_stock_balances WHERE item_id = v_item AND location_id = v_bar;
    IF v_stock <> 500 THEN
        RAISE EXCEPTION 'D1d GAGAL: stok bar tidak kembali ke 500 (dapat %)', v_stock;
    END IF;
    RAISE NOTICE 'D1d LULUS: ADMIN hapus SUBMITTED beromzet + stok kembali 500';

    -- =========================================================================
    -- 2. RLS denial untuk BARISTA pada 5 tabel keuangan baru + shift_report_deletions
    -- =========================================================================
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);

    SELECT count(*) INTO v_count FROM public.monthly_revenues;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2a GAGAL: BARISTA membaca monthly_revenues (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.monthly_purchases;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2b GAGAL: BARISTA membaca monthly_purchases (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.warehouse_stocks;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2c GAGAL: BARISTA membaca warehouse_stocks (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.daily_financial_recaps;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2d GAGAL: BARISTA membaca daily_financial_recaps (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.monthly_incentives;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2e GAGAL: BARISTA membaca monthly_incentives (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.shift_report_deletions;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2f GAGAL: BARISTA membaca shift_report_deletions (%)', v_count; END IF;

    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.daily_financial_recaps (entry_date, omzet_moka, created_by) VALUES (DATE %L, 100, %L)', '2026-07-11', v_barista),
        '42501', 'R2g (BARISTA INSERT daily_financial_recaps ditolak)');
    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.monthly_purchases (period_month, item_id, created_by) VALUES (DATE %L, %L, %L)', '2026-07-01', v_item, v_barista),
        '42501', 'R2h (BARISTA INSERT monthly_purchases ditolak)');
    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.warehouse_stocks (period_month, item_id, created_by) VALUES (DATE %L, %L, %L)', '2026-07-01', v_item, v_barista),
        '42501', 'R2i (BARISTA INSERT warehouse_stocks ditolak)');
    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.monthly_incentives (period_month, amount, created_by) VALUES (DATE %L, 100, %L)', '2026-08-01', v_barista),
        '42501', 'R2j (BARISTA INSERT monthly_incentives ditolak)');

    -- 2k. BARISTA dilarang mengubah monthly_warning_threshold pada items (H-4).
    PERFORM pg_temp.expect_error(
        format('UPDATE public.items SET monthly_warning_threshold = 500 WHERE id = %L', v_item),
        '42501', 'R2k (BARISTA ubah monthly_warning_threshold ditolak)');

    -- =========================================================================
    -- 3. Akun nonaktif (is_active = false) kehilangan akses baca & tulis (M-4)
    -- =========================================================================
    PERFORM set_config('request.jwt.claim.sub', v_inactive::text, true);

    SELECT count(*) INTO v_count FROM public.categories;
    IF v_count <> 0 THEN RAISE EXCEPTION 'M4a GAGAL: akun nonaktif membaca categories (%)', v_count; END IF;
    SELECT count(id) INTO v_count FROM public.items;
    IF v_count <> 0 THEN RAISE EXCEPTION 'M4b GAGAL: akun nonaktif membaca items (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.inventory_movements;
    IF v_count <> 0 THEN RAISE EXCEPTION 'M4c GAGAL: akun nonaktif membaca inventory_movements (%)', v_count; END IF;
    SELECT count(*) INTO v_count FROM public.shifts;
    IF v_count <> 0 THEN RAISE EXCEPTION 'M4d GAGAL: akun nonaktif membaca shifts (%)', v_count; END IF;

    UPDATE public.profiles SET full_name = 'Diubah Saat Nonaktif' WHERE id = v_inactive;
    RESET ROLE;
    SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_inactive AND full_name = 'Diubah Saat Nonaktif';
    IF v_count <> 0 THEN
        RAISE EXCEPTION 'M4e GAGAL: akun nonaktif berhasil mengubah namanya sendiri';
    END IF;

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_inactive::text, true);
    PERFORM pg_temp.expect_error(
        format('SELECT public.shift_auto_opening(%L, %L)', gen_random_uuid(), v_item),
        '42501', 'M4f (akun nonaktif ditolak memanggil shift_auto_opening)');
    RESET ROLE;

    RAISE NOTICE 'HASIL AKHIR 11: SEMUA UJI DELETE SHIFT, RLS 5 TABEL BARU, & AKUN NONAKTIF LULUS';
END $$;

ROLLBACK;
