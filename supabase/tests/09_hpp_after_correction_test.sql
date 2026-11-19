-- ==============================================================================
-- Rahardjo Coffee: HPP tidak berlipat setelah koreksi laporan shift
-- File: supabase/tests/09_hpp_after_correction_test.sql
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
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('a9000000-0000-4000-8000-000000000001', 'hppbarista@staff.rahardjo.app', '{"full_name":"HPP Barista"}'),
    ('a9000000-0000-4000-8000-000000000002', 'hppadmin@staff.rahardjo.app', '{"full_name":"HPP Admin"}');
UPDATE public.profiles SET role = 'ADMIN', is_active = true WHERE id = 'a9000000-0000-4000-8000-000000000002';
INSERT INTO public.categories (id, name) VALUES ('a9000000-0000-4000-8000-0000000000c1', 'Kategori HPP');
INSERT INTO public.items (id, code, name, category_id, base_unit_id)
SELECT 'a9000000-0000-4000-8000-0000000000b1', 'HPP01', 'Item HPP', 'a9000000-0000-4000-8000-0000000000c1', id
FROM public.units WHERE symbol = 'gr';
INSERT INTO public.vendors (id, name) VALUES ('a9000000-0000-4000-8000-0000000000f1', 'Vendor HPP');
-- Penerimaan POSTED: 100 gr @ 100 = HPP rata-rata 100 per gr.
INSERT INTO public.goods_receipts (id, receipt_number, vendor_id, destination_location_id, received_date, received_by, status)
SELECT 'a9000000-0000-4000-8000-0000000000a1', 'RCV-HPP-FIX', 'a9000000-0000-4000-8000-0000000000f1', id,
       (now() AT TIME ZONE 'Asia/Jakarta')::date, 'a9000000-0000-4000-8000-000000000002', 'DRAFT'
FROM public.storage_locations WHERE code = 'WH_MAIN';
INSERT INTO public.goods_receipt_lines (receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price)
SELECT 'a9000000-0000-4000-8000-0000000000a1', 'a9000000-0000-4000-8000-0000000000b1', 100, base_unit_id, 1, 100
FROM public.items WHERE id = 'a9000000-0000-4000-8000-0000000000b1';
SELECT set_config('app.invoking_rpc', 'post_goods_receipt', true);
UPDATE public.goods_receipts SET status = 'POSTED' WHERE id = 'a9000000-0000-4000-8000-0000000000a1';
-- Transfer gudang -> bar hari ini (WIB) agar laporan shift punya stok masuk.
INSERT INTO public.inventory_movements (id, movement_number, movement_type, from_location_id, to_location_id, occurred_at, notes, created_by)
SELECT 'a9000000-0000-4000-8000-0000000000d1', 'MOV-HPP-TRF', 'INTERNAL_TRANSFER',
       (SELECT id FROM public.storage_locations WHERE code = 'WH_MAIN'),
       (SELECT id FROM public.storage_locations WHERE code = 'BAR_OPS'),
       now(), 'Transfer uji HPP', 'a9000000-0000-4000-8000-000000000002';
INSERT INTO public.inventory_movement_lines (movement_id, item_id, quantity, unit_id, base_quantity)
SELECT 'a9000000-0000-4000-8000-0000000000d1', 'a9000000-0000-4000-8000-0000000000b1', 100, base_unit_id, 100
FROM public.items WHERE id = 'a9000000-0000-4000-8000-0000000000b1';
INSERT INTO public.shift_reports (id, report_date, shift_id, incharge_id, status)
SELECT 'a9000000-0000-4000-8000-0000000000e1', (now() AT TIME ZONE 'Asia/Jakarta')::date, id,
       'a9000000-0000-4000-8000-000000000001', 'DRAFT'
FROM public.shifts WHERE code = 'SHIFT_1';
INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, closing_qty)
VALUES ('a9000000-0000-4000-8000-0000000000e1', 'a9000000-0000-4000-8000-0000000000b1', 0, 100, 0, 30, 0, 0, 70);
SELECT set_config('request.jwt.claim.sub', 'a9000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
SELECT public.submit_shift_report('a9000000-0000-4000-8000-0000000000e1');
RESET ROLE;
DO $$
DECLARE
    v_month DATE := date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')::date)::date;
    v_hpp NUMERIC;
    v_qty NUMERIC;
BEGIN
    PERFORM set_config('request.jwt.claim.sub', 'a9000000-0000-4000-8000-000000000002', true);
    SET LOCAL ROLE authenticated;
    SELECT consumed_base_qty, actual_hpp INTO v_qty, v_hpp FROM public.get_hpp_month(v_month) WHERE item_id = 'a9000000-0000-4000-8000-0000000000b1';
    IF v_qty <> 30 OR v_hpp <> 3000 THEN
        RAISE EXCEPTION 'GAGAL H1: sebelum koreksi qty % hpp % (diharapkan 30 / 3000)', v_qty, v_hpp;
    END IF;
    -- Koreksi: terjual 20, penutupan 80.
    PERFORM public.correct_shift_report('a9000000-0000-4000-8000-0000000000e1', jsonb_build_object(
        'notes', 'Koreksi uji HPP',
        'lines', jsonb_build_array(jsonb_build_object(
            'item_id', 'a9000000-0000-4000-8000-0000000000b1', 'opening_qty', 0, 'incoming_1_qty', 100,
            'incoming_2_qty', 0, 'sold_qty', 20, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', 80))),
        'Salah hitung');
    SELECT consumed_base_qty, actual_hpp INTO v_qty, v_hpp FROM public.get_hpp_month(v_month) WHERE item_id = 'a9000000-0000-4000-8000-0000000000b1';
    IF v_qty <> 20 OR v_hpp <> 2000 THEN
        RAISE EXCEPTION 'GAGAL H2: setelah koreksi qty % hpp % (diharapkan 20 / 2000)', v_qty, v_hpp;
    END IF;
    -- Koreksi kedua: terjual 25 (offset dari koreksi pertama ikut dinetralkan).
    PERFORM public.correct_shift_report('a9000000-0000-4000-8000-0000000000e1', jsonb_build_object(
        'notes', 'Koreksi kedua',
        'lines', jsonb_build_array(jsonb_build_object(
            'item_id', 'a9000000-0000-4000-8000-0000000000b1', 'opening_qty', 0, 'incoming_1_qty', 100,
            'incoming_2_qty', 0, 'sold_qty', 25, 'calibration_qty', 0, 'waste_qty', 0, 'closing_qty', 75))),
        'Hitung ulang');
    SELECT consumed_base_qty, actual_hpp INTO v_qty, v_hpp FROM public.get_hpp_month(v_month) WHERE item_id = 'a9000000-0000-4000-8000-0000000000b1';
    IF v_qty <> 25 OR v_hpp <> 2500 THEN
        RAISE EXCEPTION 'GAGAL H3: setelah koreksi kedua qty % hpp % (diharapkan 25 / 2500)', v_qty, v_hpp;
    END IF;
    RESET ROLE;
    RAISE NOTICE 'LULUS 09: HPP mengikuti konsumsi bersih sebelum, sesudah koreksi, dan koreksi berulang.';
END $$;
ROLLBACK;
