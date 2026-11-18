-- ==============================================================================
-- Rahardjo Coffee — Stok Opname Test
-- File: supabase/tests/03_stocktake_test.sql
-- Jalankan hanya di Postgres lokal setelah bootstrap + migrasi. Jangan di remote.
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

    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'vault' AND tablename = 'secrets') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud! DILARANG KERAS menjalankan test di database remote!';
    END IF;

    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'SAFETY GUARD LULUS: Terverifikasi Local Disposable DB (%)', v_current_db;
    RAISE NOTICE '=======================================================';
END $$;

BEGIN;

DO $$
DECLARE
    v_admin_id UUID := 'a1111111-1111-4111-8111-111111111111';
    v_barista_id UUID := 'b2222222-2222-4222-8222-222222222222';
    v_inactive_id UUID := 'c3333333-3333-4333-8333-333333333333';
    v_cat_id UUID;
    v_unit_id UUID;
    v_vendor_id UUID;
    v_wh_id UUID;
    v_bar_id UUID;
    v_item_a UUID;
    v_item_b UUID;
    v_item_c UUID;
    v_item_d UUID;
    v_item_e UUID;
    v_rcv_b1 UUID;
    v_rcv_b2 UUID;
    v_rcv_c UUID;
    v_rcv_d UUID;
    v_stocktake_id UUID;
    v_empty_id UUID;
    v_bad_id UUID;
    v_bar_id_doc UUID;
    v_sys_b NUMERIC;
    v_sys_c NUMERIC;
    v_sys_d NUMERIC;
    v_balance NUMERIC;
    v_mov_count INTEGER;
    v_line_count INTEGER;
    v_cost NUMERIC;
    v_from UUID;
    v_to UUID;
    v_qty NUMERIC;
    v_base NUMERIC;
    v_op_succeeded BOOLEAN;
    v_error_caught BOOLEAN;
    v_error_msg TEXT;
BEGIN
    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'MENJALANKAN TEST STOK OPNAME';
    RAISE NOTICE '=======================================================';

    INSERT INTO auth.users (id, email) VALUES
        (v_admin_id, 'stocktake-admin@rahardjo.test'),
        (v_barista_id, 'stocktake-barista@rahardjo.test'),
        (v_inactive_id, 'stocktake-inactive@rahardjo.test');

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'ADMIN' AND is_active = true) THEN
        SET ROLE service_role;
        PERFORM public.bootstrap_initial_admin('stocktake-admin@rahardjo.test');
        RESET ROLE;
    ELSE
        UPDATE public.profiles SET role = 'ADMIN', is_active = true WHERE id = v_admin_id;
    END IF;

    UPDATE public.profiles SET role = 'ADMIN', is_active = false WHERE id = v_inactive_id;

    SELECT id INTO v_unit_id FROM public.units WHERE symbol = 'gr';
    IF v_unit_id IS NULL THEN
        RAISE EXCEPTION 'UJI SETUP GAGAL: satuan gr tidak ada.';
    END IF;

    INSERT INTO public.categories (name) VALUES ('Bahan Uji Opname') RETURNING id INTO v_cat_id;
    INSERT INTO public.vendors (name) VALUES ('Vendor Uji Opname') RETURNING id INTO v_vendor_id;
    SELECT id INTO v_wh_id FROM public.storage_locations WHERE code = 'WH_MAIN';
    SELECT id INTO v_bar_id FROM public.storage_locations WHERE code = 'BAR_OPS';

    INSERT INTO public.items (code, name, category_id, base_unit_id, default_unit_cost) VALUES
        ('STO-A', 'Item Saldo Awal', v_cat_id, v_unit_id, 999),
        ('STO-B', 'Item Naik', v_cat_id, v_unit_id, 999),
        ('STO-C', 'Item Turun', v_cat_id, v_unit_id, 999),
        ('STO-D', 'Item Sama', v_cat_id, v_unit_id, 999),
        ('STO-E', 'Item Nol', v_cat_id, v_unit_id, 999)
    ;
    SELECT id INTO v_item_a FROM public.items WHERE code = 'STO-A';
    SELECT id INTO v_item_b FROM public.items WHERE code = 'STO-B';
    SELECT id INTO v_item_c FROM public.items WHERE code = 'STO-C';
    SELECT id INTO v_item_d FROM public.items WHERE code = 'STO-D';
    SELECT id INTO v_item_e FROM public.items WHERE code = 'STO-E';

    INSERT INTO public.goods_receipts (
        receipt_number, vendor_id, destination_location_id, received_date, received_by, status
    ) VALUES
        ('RCV-STO-B1', v_vendor_id, v_wh_id, DATE '2026-11-01', v_admin_id, 'DRAFT'),
        ('RCV-STO-B2', v_vendor_id, v_wh_id, DATE '2026-11-10', v_admin_id, 'DRAFT'),
        ('RCV-STO-C', v_vendor_id, v_wh_id, DATE '2026-11-05', v_admin_id, 'DRAFT'),
        ('RCV-STO-D', v_vendor_id, v_wh_id, DATE '2026-11-06', v_admin_id, 'DRAFT');
    SELECT id INTO v_rcv_b1 FROM public.goods_receipts WHERE receipt_number = 'RCV-STO-B1';
    SELECT id INTO v_rcv_b2 FROM public.goods_receipts WHERE receipt_number = 'RCV-STO-B2';
    SELECT id INTO v_rcv_c FROM public.goods_receipts WHERE receipt_number = 'RCV-STO-C';
    SELECT id INTO v_rcv_d FROM public.goods_receipts WHERE receipt_number = 'RCV-STO-D';

    INSERT INTO public.goods_receipt_lines (
        receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price
    ) VALUES
        (v_rcv_b1, v_item_b, 4, v_unit_id, 1, 1000),
        (v_rcv_b2, v_item_b, 2, v_unit_id, 1, 15000),
        (v_rcv_c, v_item_c, 5, v_unit_id, 1, 8000),
        (v_rcv_d, v_item_d, 1, v_unit_id, 1, 4000);

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    PERFORM public.post_goods_receipt(v_rcv_b1);
    PERFORM public.post_goods_receipt(v_rcv_b2);
    PERFORM public.post_goods_receipt(v_rcv_c);
    PERFORM public.post_goods_receipt(v_rcv_d);
    RESET ROLE;

    -- UJI 1: BARISTA tidak boleh membuat atau memposting
    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_id::text, true);
    BEGIN
        INSERT INTO public.stocktakes (location_id, counted_on, reason, created_by)
        VALUES (v_wh_id, DATE '2026-11-17', 'Coba barista', v_barista_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
        v_error_msg := SQLERRM;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 1A GAGAL: BARISTA berhasil membuat stok opname.';
    END IF;
    RAISE NOTICE 'UJI 1A LULUS: BARISTA ditolak membuat stok opname (%).', v_error_msg;

    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_id::text, true);
    BEGIN
        PERFORM public.post_stocktake(gen_random_uuid());
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
        v_error_msg := SQLERRM;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR v_error_msg NOT LIKE '%hanya ADMIN%' THEN
        RAISE EXCEPTION 'UJI 1B GAGAL: BARISTA tidak ditolak di post_stocktake (%).', v_error_msg;
    END IF;
    RAISE NOTICE 'UJI 1B LULUS: BARISTA ditolak memposting (%).', v_error_msg;

    -- UJI 2: anon tidak punya hak eksekusi
    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE anon;
    BEGIN
        PERFORM public.post_stocktake(gen_random_uuid());
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true;
        v_error_msg := SQLERRM;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 2 GAGAL: anon dapat memanggil post_stocktake.';
    END IF;
    RAISE NOTICE 'UJI 2 LULUS: anon ditolak memanggil post_stocktake.';

    -- UJI 3: akun nonaktif ditolak
    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_inactive_id::text, true);
    BEGIN
        PERFORM public.post_stocktake(gen_random_uuid());
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
        v_error_msg := SQLERRM;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR v_error_msg NOT LIKE '%dinonaktifkan%' THEN
        RAISE EXCEPTION 'UJI 3 GAGAL: akun nonaktif lolos post_stocktake (%).', v_error_msg;
    END IF;
    RAISE NOTICE 'UJI 3 LULUS: akun nonaktif ditolak.';

    SELECT stock_on_hand INTO v_sys_b FROM public.v_stock_balances WHERE item_id = v_item_b AND location_id = v_wh_id;
    SELECT stock_on_hand INTO v_sys_c FROM public.v_stock_balances WHERE item_id = v_item_c AND location_id = v_wh_id;
    SELECT stock_on_hand INTO v_sys_d FROM public.v_stock_balances WHERE item_id = v_item_d AND location_id = v_wh_id;
    IF v_sys_b <> 6 OR v_sys_c <> 5 OR v_sys_d <> 1 THEN
        RAISE EXCEPTION 'UJI SETUP GAGAL: saldo penerimaan tidak sesuai (B %, C %, D %).', v_sys_b, v_sys_c, v_sys_d;
    END IF;

    -- UJI 4: dokumen kosong dan posting ulang
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    INSERT INTO public.stocktakes (location_id, counted_on, reason, created_by)
    VALUES (v_wh_id, DATE '2026-11-17', 'Dokumen kosong', v_admin_id)
    RETURNING id INTO v_empty_id;
    RESET ROLE;

    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    BEGIN
        PERFORM public.post_stocktake(v_empty_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
        v_error_msg := SQLERRM;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR v_error_msg NOT LIKE '%minimal satu baris%' THEN
        RAISE EXCEPTION 'UJI 4A GAGAL: dokumen tanpa baris terposting (%).', v_error_msg;
    END IF;
    IF (SELECT status FROM public.stocktakes WHERE id = v_empty_id) <> 'DRAFT' THEN
        RAISE EXCEPTION 'UJI 4A GAGAL: status berubah padahal posting ditolak.';
    END IF;
    RAISE NOTICE 'UJI 4A LULUS: dokumen tanpa baris ditolak.';

    -- UJI 5: posting campuran saldo awal, naik, turun, dan selisih nol
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    INSERT INTO public.stocktakes (location_id, counted_on, reason, created_by)
    VALUES (v_wh_id, DATE '2026-11-17', 'Hitung fisik bersama', v_admin_id)
    RETURNING id INTO v_stocktake_id;
    INSERT INTO public.stocktake_lines (stocktake_id, item_id, system_qty, counted_qty) VALUES
        (v_stocktake_id, v_item_a, 0, 3),
        (v_stocktake_id, v_item_b, v_sys_b, 8),
        (v_stocktake_id, v_item_c, v_sys_c, 2),
        (v_stocktake_id, v_item_d, v_sys_d, 1),
        (v_stocktake_id, v_item_e, 0, 0);
    PERFORM public.post_stocktake(v_stocktake_id);
    RESET ROLE;

    IF (SELECT status FROM public.stocktakes WHERE id = v_stocktake_id) <> 'POSTED' THEN
        RAISE EXCEPTION 'UJI 5 GAGAL: status tidak POSTED.';
    END IF;
    IF (SELECT posted_at FROM public.stocktakes WHERE id = v_stocktake_id) IS NULL THEN
        RAISE EXCEPTION 'UJI 5 GAGAL: posted_at kosong.';
    END IF;

    SELECT count(*) INTO v_mov_count
    FROM public.inventory_movements
    WHERE reference_type = 'STOCKTAKE' AND reference_id = v_stocktake_id AND movement_type = 'OPENING_BALANCE';
    IF v_mov_count <> 1 THEN
        RAISE EXCEPTION 'UJI 5A GAGAL: header OPENING_BALANCE = %', v_mov_count;
    END IF;

    SELECT count(*) INTO v_mov_count
    FROM public.inventory_movements
    WHERE reference_type = 'STOCKTAKE' AND reference_id = v_stocktake_id AND movement_type = 'STOCKTAKE_ADJUSTMENT';
    IF v_mov_count <> 2 THEN
        RAISE EXCEPTION 'UJI 5B GAGAL: header STOCKTAKE_ADJUSTMENT = %', v_mov_count;
    END IF;

    SELECT m.from_location_id, m.to_location_id, l.quantity, l.base_quantity, l.unit_cost_snapshot
    INTO v_from, v_to, v_qty, v_base, v_cost
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    WHERE m.reference_id = v_stocktake_id AND m.movement_type = 'OPENING_BALANCE' AND l.item_id = v_item_a;
    IF v_from IS NOT NULL OR v_to <> v_wh_id OR v_qty <> 3 OR v_base <> 3 OR v_cost <> 0 THEN
        RAISE EXCEPTION 'UJI 5C GAGAL: saldo awal tidak sesuai (from %, to %, qty %, base %, cost %).', v_from, v_to, v_qty, v_base, v_cost;
    END IF;

    SELECT m.from_location_id, m.to_location_id, l.quantity, l.base_quantity, l.unit_cost_snapshot
    INTO v_from, v_to, v_qty, v_base, v_cost
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    WHERE m.reference_id = v_stocktake_id AND m.to_location_id = v_wh_id AND m.movement_type = 'STOCKTAKE_ADJUSTMENT' AND l.item_id = v_item_b;
    IF v_from IS NOT NULL OR v_qty <> 2 OR v_base <> 2 OR v_cost <> 15000 THEN
        RAISE EXCEPTION 'UJI 5D GAGAL: kenaikan tidak memakai harga penerimaan terakhir (qty %, cost %).', v_qty, v_cost;
    END IF;

    SELECT m.from_location_id, m.to_location_id, l.quantity, l.base_quantity, l.unit_cost_snapshot
    INTO v_from, v_to, v_qty, v_base, v_cost
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    WHERE m.reference_id = v_stocktake_id AND m.from_location_id = v_wh_id AND l.item_id = v_item_c;
    IF v_to IS NOT NULL OR v_qty <> 3 OR v_base <> 3 OR v_cost <> 8000 THEN
        RAISE EXCEPTION 'UJI 5E GAGAL: penurunan tidak sesuai (qty %, cost %).', v_qty, v_cost;
    END IF;

    SELECT count(*) INTO v_line_count
    FROM public.inventory_movement_lines l
    JOIN public.inventory_movements m ON m.id = l.movement_id
    WHERE m.reference_id = v_stocktake_id AND l.item_id IN (v_item_d, v_item_e);
    IF v_line_count <> 0 THEN
        RAISE EXCEPTION 'UJI 5F GAGAL: selisih nol tetap membuat mutasi.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.inventory_movement_lines l
        JOIN public.inventory_movements m ON m.id = l.movement_id
        WHERE m.reference_id = v_stocktake_id AND l.unit_cost_snapshot = 999
    ) THEN
        RAISE EXCEPTION 'UJI 5G GAGAL: snapshot memakai default_unit_cost.';
    END IF;

    SELECT stock_on_hand INTO v_balance FROM public.v_stock_balances WHERE item_id = v_item_a AND location_id = v_wh_id;
    IF v_balance <> 3 THEN
        RAISE EXCEPTION 'UJI 5H GAGAL: saldo A = %', v_balance;
    END IF;
    SELECT stock_on_hand INTO v_balance FROM public.v_stock_balances WHERE item_id = v_item_b AND location_id = v_wh_id;
    IF v_balance <> 8 THEN
        RAISE EXCEPTION 'UJI 5H GAGAL: saldo B = %', v_balance;
    END IF;
    SELECT stock_on_hand INTO v_balance FROM public.v_stock_balances WHERE item_id = v_item_c AND location_id = v_wh_id;
    IF v_balance <> 2 THEN
        RAISE EXCEPTION 'UJI 5H GAGAL: saldo C = %', v_balance;
    END IF;
    SELECT stock_on_hand INTO v_balance FROM public.v_stock_balances WHERE item_id = v_item_d AND location_id = v_wh_id;
    IF v_balance <> 1 THEN
        RAISE EXCEPTION 'UJI 5H GAGAL: saldo D = %', v_balance;
    END IF;
    RAISE NOTICE 'UJI 5 LULUS: mutasi per arah, biaya dari penerimaan terakhir, selisih nol dilewati.';

    -- UJI 6: posting ulang ditolak
    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    BEGIN
        PERFORM public.post_stocktake(v_stocktake_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 6 GAGAL: stok opname POSTED bisa diposting ulang.';
    END IF;
    RAISE NOTICE 'UJI 6 LULUS: posting ulang ditolak.';

    -- UJI 7: system_qty basi ditolak, saldo tidak berubah
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    INSERT INTO public.stocktakes (location_id, counted_on, reason, created_by)
    VALUES (v_wh_id, DATE '2026-11-17', 'Hitungan basi', v_admin_id)
    RETURNING id INTO v_bad_id;
    INSERT INTO public.stocktake_lines (stocktake_id, item_id, system_qty, counted_qty)
    VALUES (v_bad_id, v_item_b, 1, 8);
    RESET ROLE;

    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    BEGIN
        PERFORM public.post_stocktake(v_bad_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
        v_error_msg := SQLERRM;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR v_error_msg NOT LIKE '%Kuantitas sistem%' THEN
        RAISE EXCEPTION 'UJI 7 GAGAL: system_qty basi tidak ditolak (%).', v_error_msg;
    END IF;
    SELECT stock_on_hand INTO v_balance FROM public.v_stock_balances WHERE item_id = v_item_b AND location_id = v_wh_id;
    IF v_balance <> 8 OR (SELECT status FROM public.stocktakes WHERE id = v_bad_id) <> 'DRAFT' THEN
        RAISE EXCEPTION 'UJI 7 GAGAL: saldo atau status berubah setelah penolakan.';
    END IF;
    RAISE NOTICE 'UJI 7 LULUS: system_qty tidak dipercaya.';

    -- UJI 8: hasil posting tidak di bawah nol (hitung 0 dari saldo positif)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    INSERT INTO public.stocktakes (location_id, counted_on, reason, created_by)
    VALUES (v_wh_id, DATE '2026-11-17', 'Habiskan sisa yang terhitung', v_admin_id)
    RETURNING id INTO v_bad_id;
    INSERT INTO public.stocktake_lines (stocktake_id, item_id, system_qty, counted_qty)
    VALUES (v_bad_id, v_item_d, 1, 0);
    PERFORM public.post_stocktake(v_bad_id);
    RESET ROLE;
    SELECT stock_on_hand INTO v_balance FROM public.v_stock_balances WHERE item_id = v_item_d AND location_id = v_wh_id;
    IF v_balance <> 0 THEN
        RAISE EXCEPTION 'UJI 8 GAGAL: saldo setelah hitung nol = %', v_balance;
    END IF;
    v_op_succeeded := false;
    v_error_caught := false;
    BEGIN
        INSERT INTO public.stocktake_lines (stocktake_id, item_id, system_qty, counted_qty)
        VALUES (v_empty_id, v_item_e, 0, -1);
        v_op_succeeded := true;
    EXCEPTION WHEN check_violation THEN
        v_error_caught := true;
    END;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 8 GAGAL: counted_qty negatif tersimpan.';
    END IF;
    RAISE NOTICE 'UJI 8 LULUS: hasil posting tidak di bawah nol dan hitung negatif ditolak.';

    -- UJI 9: lokasi tanpa mutasi sebelumnya tetap OPENING meski item sudah punya penerimaan di lokasi lain
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    INSERT INTO public.stocktakes (location_id, counted_on, reason, created_by)
    VALUES (v_bar_id, DATE '2026-11-17', 'Hitung awal area bar', v_admin_id)
    RETURNING id INTO v_bar_id_doc;
    INSERT INTO public.stocktake_lines (stocktake_id, item_id, system_qty, counted_qty)
    VALUES (v_bar_id_doc, v_item_b, 0, 1);
    PERFORM public.post_stocktake(v_bar_id_doc);
    RESET ROLE;

    SELECT m.movement_type, m.to_location_id, l.unit_cost_snapshot
    INTO v_error_msg, v_to, v_cost
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    WHERE m.reference_id = v_bar_id_doc AND l.item_id = v_item_b;
    IF v_error_msg <> 'OPENING_BALANCE' OR v_to <> v_bar_id OR v_cost <> 15000 THEN
        RAISE EXCEPTION 'UJI 9 GAGAL: bar bukan OPENING atau biaya salah (type %, cost %).', v_error_msg, v_cost;
    END IF;
    RAISE NOTICE 'UJI 9 LULUS: saldo awal per lokasi memakai biaya penerimaan terakhir.';

    -- UJI 10: hapus ditolak, mutasi klien ditolak, spoof status ditolak, barista boleh membaca
    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    BEGIN
        DELETE FROM public.stocktakes WHERE id = v_stocktake_id;
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 10A GAGAL: DELETE stok opname tidak ditolak privilege.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.stocktakes WHERE id = v_stocktake_id) THEN
        RAISE EXCEPTION 'UJI 10A GAGAL: baris stok opname terhapus.';
    END IF;

    v_op_succeeded := false;
    v_error_caught := false;
    BEGIN
        DELETE FROM public.stocktakes WHERE id = v_stocktake_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
    END;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 10B GAGAL: pemilik tabel berhasil menghapus stok opname.';
    END IF;

    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_id::text, true);
    BEGIN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, to_location_id, reference_type, reference_id, created_by
        ) VALUES (
            'MOV-FAKE-STO', 'OPENING_BALANCE', v_wh_id, 'STOCKTAKE', v_stocktake_id, v_barista_id
        );
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 10C GAGAL: klien berhasil menulis mutasi.';
    END IF;

    v_op_succeeded := false;
    v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    PERFORM set_config('app.invoking_rpc', 'post_stocktake', true);
    BEGIN
        UPDATE public.stocktakes SET status = 'POSTED', posted_at = now() WHERE id = v_empty_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR (SELECT status FROM public.stocktakes WHERE id = v_empty_id) <> 'DRAFT' THEN
        RAISE EXCEPTION 'UJI 10D GAGAL: spoof GUC mengubah status.';
    END IF;

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_id::text, true);
    IF (SELECT count(*) FROM public.stocktakes WHERE id = v_stocktake_id AND status = 'POSTED') <> 1 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 10E GAGAL: BARISTA tidak dapat membaca stok opname.';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 10 LULUS: hapus, mutasi klien, dan spoof status ditolak. BARISTA dapat membaca.';

    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'HASIL AKHIR: SELURUH SKENARIO STOK OPNAME LULUS';
    RAISE NOTICE '=======================================================';
END $$;

ROLLBACK;
