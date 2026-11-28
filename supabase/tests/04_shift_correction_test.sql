-- ==============================================================================
-- Koreksi laporan shift SUBMITTED (jejak audit + balik stok).
-- File: supabase/tests/04_shift_correction_test.sql
-- Jalankan hanya di Postgres lokal, setelah 00_local_bootstrap.sql dan seluruh migrasi.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Explicit Environment Safety Guard (CRITICAL ITEM 4)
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
    v_admin UUID := 'c4c4c4c4-0000-4000-8000-000000000001';
    v_barista UUID := 'c4c4c4c4-0000-4000-8000-000000000002';
    v_cat UUID;
    v_unit UUID;
    v_item UUID;
    v_bar UUID;
    v_shift1 UUID;
    v_shift2 UUID;
    v_report UUID;
    v_draft UUID;
    v_submitted_at TIMESTAMPTZ;
    v_stock NUMERIC;
    v_revenue NUMERIC;
    v_status TEXT;
    v_notes TEXT;
    v_sold NUMERIC;
    v_before_sold NUMERIC;
    v_after_sold NUMERIC;
    v_count INT;
    v_net_sold NUMERIC;
    v_payload JSONB;
BEGIN
    INSERT INTO auth.users (id, email) VALUES
        (v_admin, 'corr-admin@test.local'),
        (v_barista, 'corr-barista@test.local');
    UPDATE public.profiles SET role = 'ADMIN' WHERE id = v_admin;

    INSERT INTO public.categories (name) VALUES ('Kategori Koreksi') RETURNING id INTO v_cat;
    SELECT id INTO v_unit FROM public.units WHERE symbol = 'gr';
    IF v_unit IS NULL THEN
        RAISE EXCEPTION 'Satuan gr tidak ada. Migrasi seed belum dijalankan.';
    END IF;
    INSERT INTO public.items (code, name, category_id, base_unit_id)
    VALUES ('CORR-T-01', 'Biji Uji Koreksi', v_cat, v_unit)
    RETURNING id INTO v_item;

    SELECT id INTO v_bar FROM public.storage_locations WHERE code = 'BAR_OPS';
    SELECT id INTO v_shift1 FROM public.shifts WHERE code = 'SHIFT_1';
    SELECT id INTO v_shift2 FROM public.shifts WHERE code = 'SHIFT_2';

    INSERT INTO public.inventory_movements (
        movement_number, movement_type, to_location_id, reference_type, created_by, notes
    ) VALUES (
        'MOV-OPEN-CORR-TEST', 'OPENING_BALANCE', v_bar, 'MANUAL_ADJUSTMENT', v_admin, 'Stok awal uji koreksi'
    );
    INSERT INTO public.inventory_movement_lines (
        movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
    )
    SELECT m.id, v_item, 1000, v_unit, 1000, 0
    FROM public.inventory_movements m
    WHERE m.movement_number = 'MOV-OPEN-CORR-TEST';

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);

    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status, notes)
    VALUES (DATE '2026-04-02', v_shift1, v_barista, 'DRAFT', 'Catatan awal')
    RETURNING id INTO v_report;

    INSERT INTO public.shift_report_lines (
        shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty,
        sold_qty, calibration_qty, waste_qty, waste_reason, closing_qty
    ) VALUES (
        v_report, v_item, 1000, 0, 0, 100, 20, 10, 'Tumpah', 870
    );

    PERFORM public.set_shift_revenue(v_report, 150000.50);
    PERFORM public.submit_shift_report(v_report);

    RESET ROLE;
    SELECT submitted_at, status INTO v_submitted_at, v_status
    FROM public.shift_reports WHERE id = v_report;
    SELECT stock_on_hand INTO v_stock
    FROM public.v_stock_balances WHERE item_id = v_item AND location_id = v_bar;
    SELECT amount INTO v_revenue FROM public.shift_revenues WHERE shift_report_id = v_report;

    IF v_status <> 'SUBMITTED' OR v_submitted_at IS NULL OR v_stock <> 870 OR v_revenue <> 150000.50 THEN
        RAISE EXCEPTION 'Setup gagal: status %, stok %, omzet %', v_status, v_stock, v_revenue;
    END IF;

    v_payload := jsonb_build_object(
        'notes', 'Catatan diperbaiki',
        'lines', jsonb_build_array(jsonb_build_object(
            'item_id', v_item,
            'opening_qty', 1000,
            'incoming_1_qty', 0,
            'incoming_2_qty', 0,
            'sold_qty', 80,
            'calibration_qty', 10,
            'waste_qty', 5,
            'waste_reason', 'Sisa tumpah',
            'closing_qty', 905
        ))
    );

    -- C1: barista tidak boleh mengoreksi
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista::text, true);
    PERFORM pg_temp.expect_error(
        format('SELECT public.correct_shift_report(%L, %L, %L)', v_report, v_payload, 'Salah hitung'),
        '42501',
        'C1 barista ditolak'
    );

    -- C2: alasan wajib
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    PERFORM pg_temp.expect_error(
        format('SELECT public.correct_shift_report(%L, %L, %L)', v_report, v_payload, '   '),
        '22023',
        'C2 alasan kosong'
    );

    -- C3: stok akhir negatif
    PERFORM pg_temp.expect_error(
        format(
            'SELECT public.correct_shift_report(%L, %L, %L)',
            v_report,
            jsonb_build_object('notes', 'x', 'lines', jsonb_build_array(jsonb_build_object(
                'item_id', v_item, 'opening_qty', 1000, 'incoming_1_qty', 0, 'incoming_2_qty', 0,
                'sold_qty', 2000, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', -1000
            ))),
            'Terlalu besar'
        ),
        '22023',
        'C3 stok akhir negatif'
    );

    -- C4: pemakaian melebihi stok fisik setelah offset (stok akhir rumus masih non-negatif)
    PERFORM pg_temp.expect_error(
        format(
            'SELECT public.correct_shift_report(%L, %L, %L)',
            v_report,
            jsonb_build_object('notes', 'x', 'lines', jsonb_build_array(jsonb_build_object(
                'item_id', v_item, 'opening_qty', 5000, 'incoming_1_qty', 0, 'incoming_2_qty', 0,
                'sold_qty', 2000, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', 3000
            ))),
            'Stok fisik kurang'
        ),
        'P0001',
        'C4 stok fisik kurang'
    );

    RESET ROLE;
    SELECT stock_on_hand INTO v_stock
    FROM public.v_stock_balances WHERE item_id = v_item AND location_id = v_bar;
    IF v_stock <> 870 THEN
        RAISE EXCEPTION 'C4b gagal: percobaan ditolak mengubah stok menjadi %', v_stock;
    END IF;
    IF EXISTS (SELECT 1 FROM public.shift_report_corrections WHERE shift_report_id = v_report) THEN
        RAISE EXCEPTION 'C4c gagal: koreksi tercatat padahal RPC ditolak';
    END IF;

    -- C5: update langsung laporan SUBMITTED ditolak, termasuk spoof GUC oleh klien
    PERFORM pg_temp.expect_error(
        format('UPDATE public.shift_reports SET notes = %L WHERE id = %L', 'Diam-diam', v_report),
        '42501',
        'C5a update catatan tanpa RPC'
    );
    PERFORM pg_temp.expect_error(
        format('UPDATE public.shift_report_lines SET sold_qty = 1, closing_qty = 969 WHERE shift_report_id = %L', v_report),
        'P0001',
        'C5b update baris tanpa RPC'
    );

    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    PERFORM set_config('app.invoking_rpc', 'correct_shift_report', true);
    UPDATE public.shift_report_lines
    SET sold_qty = 1, closing_qty = 969
    WHERE shift_report_id = v_report;
    PERFORM pg_temp.expect_error(
        format('UPDATE public.shift_reports SET notes = %L WHERE id = %L', 'Spoof admin', v_report),
        '42501',
        'C5c admin client tidak bisa mengubah SUBMITTED'
    );
    PERFORM set_config('app.invoking_rpc', '', true);
    RESET ROLE;
    SELECT sold_qty INTO v_sold FROM public.shift_report_lines WHERE shift_report_id = v_report;
    IF v_sold <> 100 THEN
        RAISE EXCEPTION 'C5d gagal: spoof mengubah terjual menjadi %', v_sold;
    END IF;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

    -- C6: koreksi resmi
    PERFORM public.correct_shift_report(v_report, v_payload, 'Salah hitung terjual');
    RESET ROLE;

    SELECT status, notes, submitted_at INTO v_status, v_notes, v_submitted_at
    FROM public.shift_reports WHERE id = v_report;
    SELECT sold_qty INTO v_sold FROM public.shift_report_lines WHERE shift_report_id = v_report;
    SELECT stock_on_hand INTO v_stock
    FROM public.v_stock_balances WHERE item_id = v_item AND location_id = v_bar;
    SELECT amount INTO v_revenue FROM public.shift_revenues WHERE shift_report_id = v_report;
    SELECT (before_snapshot->'lines'->0->>'sold_qty')::numeric,
           (after_snapshot->'lines'->0->>'sold_qty')::numeric
    INTO v_before_sold, v_after_sold
    FROM public.shift_report_corrections
    WHERE shift_report_id = v_report;

    IF v_status <> 'SUBMITTED' OR v_notes <> 'Catatan diperbaiki' OR v_sold <> 80 THEN
        RAISE EXCEPTION 'C6 gagal: status %, catatan %, terjual %', v_status, v_notes, v_sold;
    END IF;
    IF v_submitted_at IS NULL THEN
        RAISE EXCEPTION 'C6 gagal: submitted_at terhapus';
    END IF;
    IF v_stock <> 905 THEN
        RAISE EXCEPTION 'C6 gagal: stok bar % (diharapkan 905, tidak boleh dobel potong)', v_stock;
    END IF;
    IF v_revenue <> 150000.50 THEN
        RAISE EXCEPTION 'C6 gagal: omzet berubah menjadi %', v_revenue;
    END IF;
    IF v_before_sold <> 100 OR v_after_sold <> 80 THEN
        RAISE EXCEPTION 'C6 gagal: snapshot sebelum % sesudah %', v_before_sold, v_after_sold;
    END IF;

    SELECT count(*) INTO v_count
    FROM public.inventory_movements
    WHERE reference_id = v_report AND notes = 'KOREKSI: offset SOLD_CONSUMPTION' AND movement_type = 'STOCKTAKE_ADJUSTMENT';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C6 gagal: offset terjual % (diharapkan 1)', v_count;
    END IF;

    -- C7: koreksi kedua tidak mengembalikan stok yang sudah dibalik
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    PERFORM public.correct_shift_report(
        v_report,
        jsonb_build_object('notes', 'Catatan diperbaiki', 'lines', jsonb_build_array(jsonb_build_object(
            'item_id', v_item, 'opening_qty', 1000, 'incoming_1_qty', 0, 'incoming_2_qty', 0,
            'sold_qty', 50, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', 950
        ))),
        'Kalibrasi dan rusak ternyata nol'
    );
    RESET ROLE;

    SELECT stock_on_hand INTO v_stock
    FROM public.v_stock_balances WHERE item_id = v_item AND location_id = v_bar;
    SELECT count(*) INTO v_count FROM public.shift_report_corrections WHERE shift_report_id = v_report;
    SELECT (before_snapshot->'lines'->0->>'sold_qty')::numeric INTO v_before_sold
    FROM public.shift_report_corrections
    WHERE shift_report_id = v_report AND reason = 'Salah hitung terjual';
    SELECT COALESCE(SUM(ml.base_quantity) FILTER (
               WHERE m.movement_type = 'SOLD_CONSUMPTION' AND m.from_location_id = v_bar
           ), 0)
           - COALESCE(SUM(ml.base_quantity) FILTER (
               WHERE m.notes = 'KOREKSI: offset SOLD_CONSUMPTION' AND m.to_location_id = v_bar
           ), 0)
    INTO v_net_sold
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
    WHERE m.reference_id = v_report;

    IF v_stock <> 950 OR v_count <> 2 OR v_before_sold <> 100 OR v_net_sold <> 50 THEN
        RAISE EXCEPTION 'C7 gagal: stok %, jumlah koreksi %, snapshot awal %, net terjual %',
            v_stock, v_count, v_before_sold, v_net_sold;
    END IF;
    RAISE NOTICE 'C7 LULUS: koreksi kedua stok 950, riwayat pertama tetap sold 100.';

    -- C8: riwayat koreksi tidak bisa diubah atau dihapus
    PERFORM pg_temp.expect_error(
        'UPDATE public.shift_report_corrections SET reason = ''diubah''',
        '42501',
        'C8a update riwayat'
    );
    PERFORM pg_temp.expect_error(
        'DELETE FROM public.shift_report_corrections',
        '42501',
        'C8b hapus riwayat'
    );

    -- C9: LOCKED tetap terkunci. DRAFT ditolak.
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    UPDATE public.shift_reports SET status = 'LOCKED' WHERE id = v_report;
    PERFORM pg_temp.expect_error(
        format('SELECT public.correct_shift_report(%L, %L, %L)', v_report, v_payload, 'Setelah kunci'),
        '42501',
        'C9a LOCKED'
    );

    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-04-02', v_shift2, v_barista, 'DRAFT')
    RETURNING id INTO v_draft;
    INSERT INTO public.shift_report_lines (
        shift_report_id, item_id, opening_qty, sold_qty, calibration_qty, waste_qty, closing_qty
    ) VALUES (v_draft, v_item, 1, 0, 0, 0, 1);
    PERFORM pg_temp.expect_error(
        format(
            'SELECT public.correct_shift_report(%L, %L, %L)',
            v_draft,
            jsonb_build_object('lines', jsonb_build_array(jsonb_build_object(
                'item_id', v_item, 'opening_qty', 1, 'incoming_1_qty', 0, 'incoming_2_qty', 0,
                'sold_qty', 0, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', 1
            ))),
            'Masih draft'
        ),
        '42501',
        'C9b DRAFT'
    );
    RESET ROLE;

    RAISE NOTICE 'HASIL: koreksi shift SUBMITTED lulus.';
END $$;

ROLLBACK;
