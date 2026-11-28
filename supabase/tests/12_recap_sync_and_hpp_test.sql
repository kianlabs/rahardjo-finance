-- ==============================================================================
-- Rahardjo Coffee — Recap Sync (Advisory Lock + Scoped Delete) & HPP Fixes
-- File: supabase/tests/12_recap_sync_and_hpp_test.sql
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

DO $$
DECLARE
    v_admin UUID := 'd1200000-0000-4000-8000-000000000001';
    v_barista UUID := 'd1200000-0000-4000-8000-000000000002';
    v_cat UUID;
    v_unit UUID;
    v_vendor UUID;
    v_wh UUID;
    v_bar UUID;
    v_shift1 UUID;
    v_item_gr UUID;
    v_item_mp UUID;
    v_exp_cat UUID;
    v_recap_id UUID;
    v_receipt_paid UUID;
    v_receipt_zero UUID;
    v_report_may UUID;
    v_report_del UUID;
    v_nett NUMERIC;
    v_amt NUMERIC;
    v_count INT;
    v_qty NUMERIC;
    v_wac NUMERIC;
    v_hpp NUMERIC;
BEGIN
    INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
        (v_admin, 't12-admin@test.local', '{"full_name":"T12 Admin"}'),
        (v_barista, 't12-barista@test.local', '{"full_name":"T12 Barista"}');
    UPDATE public.profiles SET role = 'ADMIN', is_active = true WHERE id = v_admin;

    -- =========================================================================
    -- 1. Recap Sync: INSERT, UPDATE, pindah bulan, DELETE + jaga expense non-rekap
    -- =========================================================================
    SELECT id INTO v_exp_cat FROM public.expense_categories WHERE name = 'Operasional' LIMIT 1;

    -- Pengeluaran legacy/non-rekap di bulan 2026-08 (payment_reference bukan REKAP-*)
    INSERT INTO public.expenses (category_id, expense_date, amount, payment_reference, notes, created_by)
    VALUES (v_exp_cat, DATE '2026-08-05', 123456, 'MANUAL-LEGACY-01', 'Beban manual lama', v_admin);

    -- 1a. INSERT daily_financial_recaps -> sync monthly_revenues & REKAP-2026-08, non-rekap utuh.
    INSERT INTO public.daily_financial_recaps (
        entry_date, omzet_moka, tax, gofood, shopee_food,
        expense_listrik_air, expense_operasional, created_by
    ) VALUES (
        DATE '2026-08-10', 2000000, 200000, 300000, 100000,
        250000, 100000, v_admin
    ) RETURNING id INTO v_recap_id;

    SELECT nett_income INTO v_nett FROM public.monthly_revenues WHERE period_month = DATE '2026-08-01';
    IF v_nett IS DISTINCT FROM 2200000 THEN
        RAISE EXCEPTION 'S1a GAGAL: nett_income 2026-08 = % (diharapkan 2200000)', v_nett;
    END IF;
    SELECT count(*) INTO v_count FROM public.expenses WHERE payment_reference = 'MANUAL-LEGACY-01';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'S1a GAGAL: expense non-rekap ikut terhapus saat INSERT rekap';
    END IF;
    SELECT count(*) INTO v_count FROM public.expenses WHERE payment_reference = 'REKAP-2026-08';
    IF v_count <> 2 THEN
        RAISE EXCEPTION 'S1a GAGAL: jumlah baris REKAP-2026-08 = % (diharapkan 2)', v_count;
    END IF;

    -- 1b. UPDATE nominal -> monthly_revenues & REKAP-2026-08 ikut berubah, non-rekap utuh.
    UPDATE public.daily_financial_recaps
    SET omzet_moka = 2500000, expense_operasional = 0, expense_sewa = 400000
    WHERE id = v_recap_id;

    SELECT nett_income INTO v_nett FROM public.monthly_revenues WHERE period_month = DATE '2026-08-01';
    IF v_nett IS DISTINCT FROM 2700000 THEN
        RAISE EXCEPTION 'S1b GAGAL: nett_income setelah UPDATE = % (diharapkan 2700000)', v_nett;
    END IF;
    SELECT amount INTO v_amt
    FROM public.expenses e
    JOIN public.expense_categories c ON c.id = e.category_id
    WHERE e.payment_reference = 'REKAP-2026-08' AND c.name = 'Sewa';
    IF v_amt IS DISTINCT FROM 400000 THEN
        RAISE EXCEPTION 'S1b GAGAL: expense Sewa REKAP-2026-08 = % (diharapkan 400000)', v_amt;
    END IF;

    -- 1c. UPDATE pindah bulan (2026-08 -> 2026-09): 2026-08 dibersihkan (non-rekap utuh!), 2026-09 terbuat.
    UPDATE public.daily_financial_recaps
    SET entry_date = DATE '2026-09-02'
    WHERE id = v_recap_id;

    IF EXISTS (SELECT 1 FROM public.monthly_revenues WHERE period_month = DATE '2026-08-01') THEN
        RAISE EXCEPTION 'S1c GAGAL: monthly_revenues 2026-08 tidak terhapus saat pindah bulan';
    END IF;
    IF EXISTS (SELECT 1 FROM public.expenses WHERE payment_reference = 'REKAP-2026-08') THEN
        RAISE EXCEPTION 'S1c GAGAL: REKAP-2026-08 tidak terhapus saat pindah bulan';
    END IF;
    SELECT count(*) INTO v_count FROM public.expenses WHERE payment_reference = 'MANUAL-LEGACY-01';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'S1c GAGAL: expense non-rekap terhapus saat pindah bulan';
    END IF;
    SELECT nett_income INTO v_nett FROM public.monthly_revenues WHERE period_month = DATE '2026-09-01';
    IF v_nett IS DISTINCT FROM 2700000 THEN
        RAISE EXCEPTION 'S1c GAGAL: monthly_revenues 2026-09 = % (diharapkan 2700000)', v_nett;
    END IF;

    -- 1d. DELETE rekap terakhir -> 2026-09 bersih, non-rekap di 2026-08 tetap utuh.
    DELETE FROM public.daily_financial_recaps WHERE id = v_recap_id;
    IF EXISTS (SELECT 1 FROM public.monthly_revenues WHERE period_month = DATE '2026-09-01') THEN
        RAISE EXCEPTION 'S1d GAGAL: monthly_revenues 2026-09 masih ada setelah DELETE';
    END IF;
    IF EXISTS (SELECT 1 FROM public.expenses WHERE payment_reference = 'REKAP-2026-09') THEN
        RAISE EXCEPTION 'S1d GAGAL: REKAP-2026-09 masih ada setelah DELETE';
    END IF;
    RAISE NOTICE 'S1 LULUS: sync_financial_recap_month (insert/update/pindah bulan/delete) + jaga expense non-rekap';

    -- =========================================================================
    -- 2. get_hpp_month: report_date bucketing, WAC fallback, no double-count, 0-cost excluded
    -- =========================================================================
    INSERT INTO public.categories (name) VALUES ('T12 Kategori') RETURNING id INTO v_cat;
    SELECT id INTO v_unit FROM public.units WHERE symbol = 'gr';
    INSERT INTO public.vendors (name) VALUES ('T12 Vendor') RETURNING id INTO v_vendor;
    SELECT id INTO v_wh FROM public.storage_locations WHERE code = 'WH_MAIN';
    SELECT id INTO v_bar FROM public.storage_locations WHERE code = 'BAR_OPS';
    SELECT id INTO v_shift1 FROM public.shifts WHERE code = 'SHIFT_1';

    INSERT INTO public.items (code, name, category_id, base_unit_id)
    VALUES ('T12-GR', 'Item GR+MP', v_cat, v_unit) RETURNING id INTO v_item_gr;
    INSERT INTO public.items (code, name, category_id, base_unit_id)
    VALUES ('T12-MP', 'Item MP Only', v_cat, v_unit) RETURNING id INTO v_item_mp;

    -- Item GR: 1 GR POSTED berbayar (100 gr @ 200) + 1 GR POSTED bonus 0-cost (100 gr @ 0)
    --          + 1 monthly_purchases (100 gr @ 500) -> WAC harus TETAP 200 (0-cost diabaikan & MP tidak double-count).
    INSERT INTO public.goods_receipts (receipt_number, vendor_id, destination_location_id, received_date, received_by, status)
    VALUES ('T12-GR-PAID', v_vendor, v_wh, DATE '2026-05-05', v_admin, 'DRAFT') RETURNING id INTO v_receipt_paid;
    INSERT INTO public.goods_receipt_lines (receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price)
    VALUES (v_receipt_paid, v_item_gr, 100, v_unit, 1, 200);
    PERFORM set_config('app.invoking_rpc', 'post_goods_receipt', true);
    UPDATE public.goods_receipts SET status = 'POSTED' WHERE id = v_receipt_paid;

    INSERT INTO public.goods_receipts (receipt_number, vendor_id, destination_location_id, received_date, received_by, status)
    VALUES ('T12-GR-ZERO', v_vendor, v_wh, DATE '2026-05-06', v_admin, 'DRAFT') RETURNING id INTO v_receipt_zero;
    INSERT INTO public.goods_receipt_lines (receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price)
    VALUES (v_receipt_zero, v_item_gr, 100, v_unit, 1, 0);
    UPDATE public.goods_receipts SET status = 'POSTED' WHERE id = v_receipt_zero;
    PERFORM set_config('app.invoking_rpc', '', true);

    INSERT INTO public.monthly_purchases (period_month, item_id, planned_qty, unit_price, cost, actual_qty, created_by)
    VALUES
        (DATE '2026-05-01', v_item_gr, 100, 500, 50000, 100, v_admin),
        -- Item MP Only: tidak punya GR, punya 1 baris MP berbayar (50 gr @ 300 = 15000) + 1 baris 0-cost -> WAC harus 300.
        (DATE '2026-05-01', v_item_mp, 50, 300, 15000, 50, v_admin),
        (DATE '2026-05-01', v_item_mp, 50, 0, 0, 50, v_admin);

    -- Stok bar untuk kedua item
    INSERT INTO public.inventory_movements (movement_number, movement_type, to_location_id, reference_type, occurred_at, created_by)
    VALUES ('MOV-T12-BAR', 'OPENING_BALANCE', v_bar, 'MANUAL_ADJUSTMENT', TIMESTAMPTZ '2026-05-01 01:00:00+00', v_admin);
    INSERT INTO public.inventory_movement_lines (movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot)
    SELECT id, v_item_gr, 500, v_unit, 500, 200 FROM public.inventory_movements WHERE movement_number = 'MOV-T12-BAR'
    UNION ALL
    SELECT id, v_item_mp, 500, v_unit, 500, 300 FROM public.inventory_movements WHERE movement_number = 'MOV-T12-BAR';

    -- Shift report bertanggal akhir Mei (2026-05-31), disubmit hari ini (di luar Mei) -> harus masuk HPP Mei, bukan bulan submit!
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-05-31', v_shift1, v_barista, 'DRAFT') RETURNING id INTO v_report_may;
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, sold_qty, closing_qty)
    VALUES
        (v_report_may, v_item_gr, 500, 10, 490),
        (v_report_may, v_item_mp, 500, 20, 480);

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);
    PERFORM public.submit_shift_report(v_report_may);

    -- Shift report kedua bertanggal 2026-05-30 lalu dihapus -> offset harus menetralkan konsumsi di Mei.
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-05-30', v_shift1, v_barista, 'DRAFT') RETURNING id INTO v_report_del;
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, sold_qty, closing_qty)
    VALUES (v_report_del, v_item_gr, 490, 15, 475);
    PERFORM public.submit_shift_report(v_report_del);
    PERFORM public.delete_shift_report(v_report_del, 'Batal shift 30 Mei');

    -- Verifikasi get_hpp_month('2026-05-01') sebagai ADMIN
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

    SELECT consumed_base_qty, weighted_average_cost, actual_hpp
      INTO v_qty, v_wac, v_hpp
      FROM public.get_hpp_month(DATE '2026-05-01')
     WHERE item_id = v_item_gr;
    IF v_qty IS DISTINCT FROM 10 OR v_wac IS DISTINCT FROM 200 OR v_hpp IS DISTINCT FROM 2000 THEN
        RAISE EXCEPTION 'H2a GAGAL: Item GR+MP Mei qty=%, wac=%, hpp=% (diharapkan 10 / 200 / 2000)', v_qty, v_wac, v_hpp;
    END IF;

    SELECT consumed_base_qty, weighted_average_cost, actual_hpp
      INTO v_qty, v_wac, v_hpp
      FROM public.get_hpp_month(DATE '2026-05-01')
     WHERE item_id = v_item_mp;
    IF v_qty IS DISTINCT FROM 20 OR v_wac IS DISTINCT FROM 300 OR v_hpp IS DISTINCT FROM 6000 THEN
        RAISE EXCEPTION 'H2b GAGAL: Item MP Only Mei qty=%, wac=%, hpp=% (diharapkan 20 / 300 / 6000)', v_qty, v_wac, v_hpp;
    END IF;

    -- Pastikan shift 31 Mei TIDAK bocor ke bulan sekarang (saat submit terjadi) jika bulan sekarang <> Mei 2026.
    IF date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)::date <> DATE '2026-05-01' THEN
        SELECT count(*) INTO v_count
        FROM public.get_hpp_month(date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)::date)
        WHERE item_id IN (v_item_gr, v_item_mp);
        IF v_count <> 0 THEN
            RAISE EXCEPTION 'H2c GAGAL: konsumsi shift 2026-05-31 bocor ke bulan saat submit (% baris)', v_count;
        END IF;
    END IF;
    RESET ROLE;

    RAISE NOTICE 'H2 LULUS: get_hpp_month report_date bucketing, WAC fallback, anti double-count, dan eksklusi 0-cost';
    RAISE NOTICE 'HASIL AKHIR 12: SEMUA UJI RECAP SYNC & HPP LULUS';
END $$;

ROLLBACK;
