-- ==============================================================================
-- Rahardjo Coffee: Stok awal laporan shift otomatis (trigger + RPC refresh)
-- File: supabase/tests/10_auto_opening_test.sql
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
-- Fixture: dua barista, satu admin, satu item. Semua transfer ke BAR_OPS dibuat lewat INSERT langsung.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('a1000000-0000-4000-8000-000000000001', 'openbarista@staff.rahardjo.app', '{"full_name":"Open Barista"}'),
    ('a1000000-0000-4000-8000-000000000002', 'openadmin@staff.rahardjo.app', '{"full_name":"Open Admin"}'),
    ('a1000000-0000-4000-8000-000000000003', 'openother@staff.rahardjo.app', '{"full_name":"Open Other"}');
UPDATE public.profiles SET role = 'ADMIN', is_active = true WHERE id = 'a1000000-0000-4000-8000-000000000002';
INSERT INTO public.categories (id, name) VALUES ('a1000000-0000-4000-8000-0000000000c1', 'Kategori Open');
INSERT INTO public.items (id, code, name, category_id, base_unit_id)
SELECT 'a1000000-0000-4000-8000-0000000000b1', 'OPN01', 'Item Open', 'a1000000-0000-4000-8000-0000000000c1', id
FROM public.units WHERE symbol = 'gr';
CREATE FUNCTION pg_temp.add_transfer(p_id UUID, p_num TEXT, p_qty NUMERIC, p_at TIMESTAMPTZ) RETURNS void
LANGUAGE sql AS $$
    INSERT INTO public.inventory_movements (id, movement_number, movement_type, from_location_id, to_location_id, occurred_at, notes, created_by)
    SELECT p_id, p_num, 'INTERNAL_TRANSFER',
           (SELECT id FROM public.storage_locations WHERE code = 'WH_MAIN'),
           (SELECT id FROM public.storage_locations WHERE code = 'BAR_OPS'),
           p_at, 'Transfer uji 10', 'a1000000-0000-4000-8000-000000000002';
    INSERT INTO public.inventory_movement_lines (movement_id, item_id, quantity, unit_id, base_quantity)
    SELECT p_id, 'a1000000-0000-4000-8000-0000000000b1', p_qty, base_unit_id, p_qty
    FROM public.items WHERE id = 'a1000000-0000-4000-8000-0000000000b1';
$$;
-- Stok bar awal 50 dari transfer 3 hari sebelum tanggal uji (saldo hari pertama).
-- Tanggal uji dipatok ke 2026-06-15 (bukan tanggal 1) agar deterministik setiap hari.
SELECT pg_temp.add_transfer('a1000000-0000-4000-8000-0000000000d1', 'MOV-OPN-1', 50, TIMESTAMPTZ '2026-06-12 05:00:00+00');
-- Shift 1 hari uji: klien mengirim opening 999 dan closing konsisten dengan 999.
INSERT INTO public.shift_reports (id, report_date, shift_id, incharge_id, status)
SELECT 'a1000000-0000-4000-8000-0000000000e1', DATE '2026-06-15', id,
       'a1000000-0000-4000-8000-000000000001', 'DRAFT'
FROM public.shifts WHERE code = 'SHIFT_1';
INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, closing_qty)
VALUES ('a1000000-0000-4000-8000-0000000000e1', 'a1000000-0000-4000-8000-0000000000b1', 999, 0, 0, 10, 0, 0, 989);
DO $$
DECLARE r RECORD;
BEGIN
    SELECT opening_qty, closing_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e1';
    IF r.opening_qty <> 50 OR r.closing_qty <> 40 THEN
        RAISE EXCEPTION 'GAGAL A1: opening/closing % / % (diharapkan 50 / 40: saldo hari pertama, opening kiriman klien ditimpa)', r.opening_qty, r.closing_qty;
    END IF;
END $$;
-- Transfer hari uji 30 (belum diklaim): tidak masuk opening, tapi bisa diklaim sebagai Masuk 1.
SELECT pg_temp.add_transfer('a1000000-0000-4000-8000-0000000000d2', 'MOV-OPN-2', 30, TIMESTAMPTZ '2026-06-15 05:00:00+00');
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
SELECT public.refresh_shift_draft_openings('a1000000-0000-4000-8000-0000000000e1');
DO $$
DECLARE r RECORD;
BEGIN
    SELECT opening_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e1';
    IF r.opening_qty <> 50 THEN
        RAISE EXCEPTION 'GAGAL A2: transfer hari ini yang belum diklaim ikut terhitung di opening (%)', r.opening_qty;
    END IF;
    UPDATE public.shift_report_lines SET incoming_1_qty = 30, sold_qty = 20, closing_qty = 60
    WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e1';
    SELECT opening_qty, closing_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e1';
    IF r.opening_qty <> 50 OR r.closing_qty <> 60 THEN
        RAISE EXCEPTION 'GAGAL A3: setelah klaim Masuk 1 opening/closing % / %', r.opening_qty, r.closing_qty;
    END IF;
END $$;
SELECT public.submit_shift_report('a1000000-0000-4000-8000-0000000000e1');
RESET ROLE;
-- Shift 2: opening harus sama dengan closing Shift 1 (60). Barista mencoba memalsukan lewat UPDATE.
INSERT INTO public.shift_reports (id, report_date, shift_id, incharge_id, status)
SELECT 'a1000000-0000-4000-8000-0000000000e2', DATE '2026-06-15', id,
       'a1000000-0000-4000-8000-000000000001', 'DRAFT'
FROM public.shifts WHERE code = 'SHIFT_2';
SET LOCAL ROLE authenticated;
INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, closing_qty)
VALUES ('a1000000-0000-4000-8000-0000000000e2', 'a1000000-0000-4000-8000-0000000000b1', 0, 0);
UPDATE public.shift_report_lines SET opening_qty = 1000, closing_qty = 1000
WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e2';
DO $$
DECLARE r RECORD;
BEGIN
    SELECT opening_qty, closing_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e2';
    IF r.opening_qty <> 60 OR r.closing_qty <> 60 THEN
        RAISE EXCEPTION 'GAGAL B1: Shift 2 opening/closing % / % (diharapkan 60 / 60, pemalsuan lewat UPDATE ditolak)', r.opening_qty, r.closing_qty;
    END IF;
END $$;
RESET ROLE;
-- Stok bar berubah setelah draft dibuat (transfer lama 10 bertanggal 2 hari lalu) lalu refresh.
-- Catatan: Shift 2 hari ini mengikuti closing Shift 1 (60) sesuai aturan serah terima Fase 4.
SELECT pg_temp.add_transfer('a1000000-0000-4000-8000-0000000000d3', 'MOV-OPN-3', 10, TIMESTAMPTZ '2026-06-13 05:00:00+00');
SELECT pg_temp.add_transfer('a1000000-0000-4000-8000-0000000000d4', 'MOV-OPN-4', 5, TIMESTAMPTZ '2026-06-15 06:00:00+00');
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE r RECORD;
BEGIN
    SELECT opening_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e2';
    IF r.opening_qty <> 60 THEN RAISE EXCEPTION 'GAGAL C0: opening berubah tanpa refresh (%)', r.opening_qty; END IF;
    PERFORM public.refresh_shift_draft_openings('a1000000-0000-4000-8000-0000000000e2');
    SELECT opening_qty, closing_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e2';
    IF r.opening_qty <> 60 OR r.closing_qty <> 60 THEN
        RAISE EXCEPTION 'GAGAL C1: setelah refresh Shift 2 opening/closing % / % (diharapkan 60 / 60 mengikuti closing Shift 1)', r.opening_qty, r.closing_qty;
    END IF;
END $$;
-- Refresh ditolak untuk SUBMITTED dan untuk barista lain (42501).
DO $$
BEGIN
    BEGIN
        PERFORM public.refresh_shift_draft_openings('a1000000-0000-4000-8000-0000000000e1');
        RAISE EXCEPTION 'GAGAL C2: refresh pada laporan SUBMITTED seharusnya ditolak';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;
    PERFORM set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000003', true);
    BEGIN
        PERFORM public.refresh_shift_draft_openings('a1000000-0000-4000-8000-0000000000e2');
        RAISE EXCEPTION 'GAGAL C3: refresh oleh barista lain seharusnya ditolak';
    EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
    END;
END $$;
-- Shift 2 mengklaim transfer hari ini 5 sebagai Masuk 1 lalu submit.
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000001', true);
UPDATE public.shift_report_lines SET incoming_1_qty = 5, closing_qty = 0
WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e2';
SELECT public.submit_shift_report('a1000000-0000-4000-8000-0000000000e2');
RESET ROLE;
-- Koreksi ADMIN pada Shift 1 tetap memakai opening kiriman admin (45).
DO $$
DECLARE r RECORD;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', 'a1000000-0000-4000-8000-000000000002', true);
    SET LOCAL ROLE authenticated;
    PERFORM public.correct_shift_report('a1000000-0000-4000-8000-0000000000e1', jsonb_build_object(
        'notes', 'Koreksi uji 10',
        'lines', jsonb_build_array(jsonb_build_object(
            'item_id', 'a1000000-0000-4000-8000-0000000000b1', 'opening_qty', 45, 'incoming_1_qty', 30,
            'incoming_2_qty', 0, 'sold_qty', 20, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', 55))),
        'Stok awal salah');
    RESET ROLE;
    SELECT opening_qty, closing_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e1';
    IF r.opening_qty <> 45 OR r.closing_qty <> 55 THEN
        RAISE EXCEPTION 'GAGAL D1: koreksi ADMIN opening/closing % / % (diharapkan 45 / 55)', r.opening_qty, r.closing_qty;
    END IF;
END $$;
-- Backfill: laporan kemarin (lebih tua dari laporan terakhir yang disubmit) tetap manual.
INSERT INTO public.shift_reports (id, report_date, shift_id, incharge_id, status)
SELECT 'a1000000-0000-4000-8000-0000000000e3', DATE '2026-06-14', id,
       'a1000000-0000-4000-8000-000000000001', 'DRAFT'
FROM public.shifts WHERE code = 'SHIFT_1';
INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, closing_qty)
VALUES ('a1000000-0000-4000-8000-0000000000e3', 'a1000000-0000-4000-8000-0000000000b1', 7, 7);
DO $$
DECLARE r RECORD;
BEGIN
    SELECT opening_qty, closing_qty INTO r FROM public.shift_report_lines WHERE shift_report_id = 'a1000000-0000-4000-8000-0000000000e3';
    IF r.opening_qty <> 7 OR r.closing_qty <> 7 THEN
        RAISE EXCEPTION 'GAGAL E1: backfill kehilangan opening manual (% / %)', r.opening_qty, r.closing_qty;
    END IF;
    RAISE NOTICE 'LULUS 10: stok awal otomatis, refresh RPC, koreksi ADMIN, dan pengecualian backfill.';
END $$;
ROLLBACK;
