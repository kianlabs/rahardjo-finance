-- Tests for 20261116000002_revenue_waste_reason_thresholds.sql
-- Local disposable Postgres only. Run after 00_local_bootstrap.sql and all migrations.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'vault') THEN
        RAISE EXCEPTION 'Refusing to run on a Supabase database.';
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
    v_admin UUID := 'aaaaaaaa-0000-0000-0000-000000000001';
    v_b1 UUID := 'aaaaaaaa-0000-0000-0000-000000000002';
    v_b2 UUID := 'aaaaaaaa-0000-0000-0000-000000000003';
    v_cat UUID; v_unit UUID; v_item UUID; v_shift UUID; v_report UUID;
    v_amount NUMERIC; v_count INT; v_flag BOOLEAN;
BEGIN
    INSERT INTO auth.users (id, email) VALUES
        (v_admin, 't2-admin@test.local'), (v_b1, 't2-b1@test.local'), (v_b2, 't2-b2@test.local');
    UPDATE public.profiles SET role = 'ADMIN' WHERE id = v_admin;

    INSERT INTO public.categories (name) VALUES ('T2 Kategori') RETURNING id INTO v_cat;
    SELECT id INTO v_unit FROM public.units WHERE symbol = 'gr';
    INSERT INTO public.items (code, name, category_id, base_unit_id, monthly_usage_limit)
    VALUES ('T2-01', 'T2 Item', v_cat, v_unit, 1000) RETURNING id INTO v_item;
    SELECT id INTO v_shift FROM public.shifts WHERE code = 'SHIFT_1';
    INSERT INTO public.shift_reports (report_date, shift_id, incharge_id, status)
    VALUES (DATE '2026-01-15', v_shift, v_b1, 'DRAFT') RETURNING id INTO v_report;

    -- R1: incharge Barista can enter revenue
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    PERFORM public.set_shift_revenue(v_report, 1250000.50);
    RAISE NOTICE 'R1 LULUS: barista penanggung jawab dapat mengisi omzet';

    -- R2: Barista cannot read the amount
    SELECT count(*) INTO v_count FROM public.shift_revenues;
    IF v_count <> 0 THEN RAISE EXCEPTION 'R2 GAGAL: BARISTA dapat membaca shift_revenues'; END IF;
    RAISE NOTICE 'R2 LULUS: BARISTA tidak dapat membaca omzet (0 baris)';

    -- R3: incharge sees only "already entered"
    v_flag := public.shift_revenue_entered(v_report);
    IF v_flag IS NOT TRUE THEN RAISE EXCEPTION 'R3 GAGAL: shift_revenue_entered tidak true'; END IF;
    RAISE NOTICE 'R3 LULUS: barista hanya melihat status omzet sudah diisi';

    -- R4: direct writes are denied
    PERFORM pg_temp.expect_error(format(
        'INSERT INTO public.shift_revenues (shift_report_id, amount, entered_by) VALUES (%L, 1, %L)', v_report, v_b1),
        '42501', 'R4');
    PERFORM pg_temp.expect_error(format(
        'UPDATE public.shift_revenues SET amount = 1 WHERE shift_report_id = %L', v_report), '42501', 'R4b');

    -- R5: invalid amounts
    PERFORM pg_temp.expect_error(format('SELECT public.set_shift_revenue(%L, -1)', v_report), '22023', 'R5a');
    PERFORM pg_temp.expect_error(format('SELECT public.set_shift_revenue(%L, 10.555)', v_report), '22023', 'R5b');
    PERFORM pg_temp.expect_error(format('SELECT public.set_shift_revenue(%L, NULL)', v_report), '22023', 'R5c');

    -- R6: another Barista cannot write or check
    PERFORM set_config('request.jwt.claim.sub', v_b2::text, true);
    PERFORM pg_temp.expect_error(format('SELECT public.set_shift_revenue(%L, 5)', v_report), '42501', 'R6a');
    PERFORM pg_temp.expect_error(format('SELECT public.shift_revenue_entered(%L)', v_report), '42501', 'R6b');

    -- R7: ADMIN reads the amount
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT amount INTO v_amount FROM public.shift_revenues WHERE shift_report_id = v_report;
    IF v_amount IS DISTINCT FROM 1250000.50 THEN RAISE EXCEPTION 'R7 GAGAL: ADMIN membaca %', v_amount; END IF;
    RAISE NOTICE 'R7 LULUS: ADMIN membaca omzet %', v_amount;

    -- W1-W3: waste reason
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    PERFORM pg_temp.expect_error(format(
        'INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, waste_qty, closing_qty) VALUES (%L, %L, 10, 2, 8)',
        v_report, v_item), '23514', 'W1 (rusak tanpa alasan)');
    PERFORM pg_temp.expect_error(format(
        'INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, waste_qty, closing_qty, waste_reason) VALUES (%L, %L, 10, 2, 8, %L)',
        v_report, v_item, '   '), '23514', 'W2 (alasan kosong)');
    PERFORM pg_temp.expect_error(format(
        'INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, waste_qty, closing_qty, waste_reason) VALUES (%L, %L, 10, 2, 8, %L)',
        v_report, v_item, repeat('x', 201)), '23514', 'W3 (alasan > 200)');
    INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, waste_qty, closing_qty, waste_reason)
    VALUES (v_report, v_item, 0, 0, 0, NULL);
    RAISE NOTICE 'W4 LULUS: baris tanpa rusak tidak wajib alasan';

    -- T1-T3: warning threshold
    SELECT count(*) INTO v_count FROM (SELECT monthly_warning_threshold FROM public.items) s;
    RAISE NOTICE 'T1 LULUS: BARISTA dapat membaca monthly_warning_threshold (% baris)', v_count;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    UPDATE public.items SET monthly_warning_threshold = 800 WHERE id = v_item;
    RAISE NOTICE 'T2 LULUS: ADMIN dapat mengatur threshold <= limit';
    PERFORM pg_temp.expect_error(format(
        'UPDATE public.items SET monthly_warning_threshold = 1500 WHERE id = %L', v_item), '23514', 'T3 (threshold > limit)');
    PERFORM pg_temp.expect_error(format(
        'UPDATE public.items SET monthly_warning_threshold = -1 WHERE id = %L', v_item), '23514', 'T4 (threshold negatif)');

    -- R8: revenue locked after submit
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    PERFORM public.submit_shift_report(v_report);
    PERFORM pg_temp.expect_error(format('SELECT public.set_shift_revenue(%L, 99)', v_report), '42501', 'R8 (omzet terkunci setelah submit)');
    RESET ROLE;

    -- R9: anon cannot call the RPC
    SET ROLE anon;
    PERFORM pg_temp.expect_error(format('SELECT public.set_shift_revenue(%L, 1)', v_report), '42501', 'R9 (anon)');
    RESET ROLE;

    RAISE NOTICE 'HASIL AKHIR 02: SEMUA UJI LULUS';
END $$;

ROLLBACK;
