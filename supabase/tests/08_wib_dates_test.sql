-- ==============================================================================
-- Tanggal operasional WIB: transfer gudang pukul 00:00-06:59 WIB harus cocok dengan
-- laporan shift bertanggal WIB yang sama (bukan tanggal UTC kemarin).
-- File: supabase/tests/08_wib_dates_test.sql
-- Jalankan hanya di Postgres lokal, setelah 00_local_bootstrap.sql dan seluruh migrasi.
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
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terhubung ke host remote (IP: %)!', v_server_ip;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'vault' AND tablename = 'secrets') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud!';
    END IF;
END $$;

BEGIN;

SET LOCAL timezone = 'UTC';

-- Fixture: satu barista, satu item, stok gudang, satu shift.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('a8000000-0000-4000-8000-000000000001', 'wibbarista@staff.rahardjo.app', '{"full_name":"WIB Barista"}');

INSERT INTO public.categories (id, name) VALUES ('a8000000-0000-4000-8000-0000000000c1', 'Kategori WIB');
INSERT INTO public.items (id, code, name, category_id, base_unit_id)
SELECT 'a8000000-0000-4000-8000-0000000000b1', 'WIB01', 'Item WIB', 'a8000000-0000-4000-8000-0000000000c1', id
FROM public.units WHERE symbol = 'gr';

-- Transfer gudang -> bar tercatat 2026-11-18 18:30 UTC = 2026-11-19 01:30 WIB.
INSERT INTO public.inventory_movements (id, movement_number, movement_type, from_location_id, to_location_id, occurred_at, notes, created_by)
SELECT 'a8000000-0000-4000-8000-0000000000d1', 'MOV-WIB-TRF', 'INTERNAL_TRANSFER',
       (SELECT id FROM public.storage_locations WHERE code = 'WH_MAIN'),
       (SELECT id FROM public.storage_locations WHERE code = 'BAR_OPS'),
       '2026-11-18 18:30:00+00', 'Transfer dini hari WIB', 'a8000000-0000-4000-8000-000000000001';
INSERT INTO public.inventory_movement_lines (movement_id, item_id, quantity, unit_id, base_quantity)
SELECT 'a8000000-0000-4000-8000-0000000000d1', 'a8000000-0000-4000-8000-0000000000b1', 100, base_unit_id, 100
FROM public.items WHERE id = 'a8000000-0000-4000-8000-0000000000b1';

-- Laporan shift bertanggal WIB 2026-11-19 yang mengklaim Masuk 1 = 100.
INSERT INTO public.shift_reports (id, report_date, shift_id, incharge_id, status)
SELECT 'a8000000-0000-4000-8000-0000000000e1', DATE '2026-11-19', id, 'a8000000-0000-4000-8000-000000000001', 'DRAFT'
FROM public.shifts WHERE code = 'SHIFT_1';
INSERT INTO public.shift_report_lines (shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty, sold_qty, calibration_qty, waste_qty, closing_qty)
VALUES ('a8000000-0000-4000-8000-0000000000e1', 'a8000000-0000-4000-8000-0000000000b1', 0, 100, 0, 30, 0, 0, 70);

-- Jalankan submit sebagai barista pemilik laporan.
SELECT set_config('request.jwt.claim.sub', 'a8000000-0000-4000-8000-000000000001', true);
SET LOCAL ROLE authenticated;
SELECT public.submit_shift_report('a8000000-0000-4000-8000-0000000000e1');
RESET ROLE;

DO $$
DECLARE
    v_status TEXT;
    v_allocated NUMERIC;
BEGIN
    SELECT status INTO v_status FROM public.shift_reports WHERE id = 'a8000000-0000-4000-8000-0000000000e1';
    IF v_status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'GAGAL: laporan tidak tersubmit (status %)', v_status;
    END IF;

    SELECT COALESCE(SUM(allocated_quantity), 0) INTO v_allocated
    FROM public.shift_transfer_allocations
    WHERE shift_report_id = 'a8000000-0000-4000-8000-0000000000e1';
    IF v_allocated <> 100 THEN
        RAISE EXCEPTION 'GAGAL: transfer dini hari WIB tidak dialokasikan (teralokasi %)', v_allocated;
    END IF;

    -- Default tanggal penerimaan barang dan stock opname mengikuti WIB.
    IF (SELECT pg_get_expr(adbin, adrelid) FROM pg_attrdef d JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
        WHERE d.adrelid = 'public.goods_receipts'::regclass AND a.attname = 'received_date') NOT ILIKE '%Asia/Jakarta%' THEN
        RAISE EXCEPTION 'GAGAL: default received_date belum WIB';
    END IF;
    IF (SELECT pg_get_expr(adbin, adrelid) FROM pg_attrdef d JOIN pg_attribute a ON a.attrelid = d.adrelid AND a.attnum = d.adnum
        WHERE d.adrelid = 'public.stocktakes'::regclass AND a.attname = 'counted_on') NOT ILIKE '%Asia/Jakarta%' THEN
        RAISE EXCEPTION 'GAGAL: default counted_on belum WIB';
    END IF;

    RAISE NOTICE 'LULUS 08: transfer 01:30 WIB teralokasi ke laporan WIB yang sama; default tanggal WIB.';
END $$;

ROLLBACK;

-- ==============================================================================
-- Minimal satu ADMIN aktif harus tetap ada.
-- ==============================================================================
BEGIN;

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    ('a8000000-0000-4000-8000-0000000000a1', 'wibadmin1@staff.rahardjo.app', '{"full_name":"Admin Satu"}'),
    ('a8000000-0000-4000-8000-0000000000a2', 'wibadmin2@staff.rahardjo.app', '{"full_name":"Admin Dua"}');

-- Sebagai superuser (seperti bootstrap): jadikan hanya dua akun ini ADMIN aktif.
UPDATE public.profiles SET is_active = false WHERE role = 'ADMIN' AND id NOT IN (
    'a8000000-0000-4000-8000-0000000000a1', 'a8000000-0000-4000-8000-0000000000a2');
UPDATE public.profiles SET role = 'ADMIN', is_active = true
WHERE id IN ('a8000000-0000-4000-8000-0000000000a1', 'a8000000-0000-4000-8000-0000000000a2');

DO $$
BEGIN
    -- Menonaktifkan satu dari dua ADMIN aktif boleh.
    UPDATE public.profiles SET is_active = false WHERE id = 'a8000000-0000-4000-8000-0000000000a2';

    -- Menonaktifkan ADMIN aktif terakhir ditolak.
    BEGIN
        UPDATE public.profiles SET is_active = false WHERE id = 'a8000000-0000-4000-8000-0000000000a1';
        RAISE EXCEPTION 'GAGAL: ADMIN aktif terakhir berhasil dinonaktifkan';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    -- Menurunkan ADMIN aktif terakhir menjadi BARISTA juga ditolak.
    BEGIN
        UPDATE public.profiles SET role = 'BARISTA' WHERE id = 'a8000000-0000-4000-8000-0000000000a1';
        RAISE EXCEPTION 'GAGAL: ADMIN aktif terakhir berhasil diturunkan';
    EXCEPTION WHEN check_violation THEN
        NULL;
    END;

    -- Mengaktifkan kembali ADMIN kedua lalu menonaktifkan yang pertama boleh.
    UPDATE public.profiles SET is_active = true WHERE id = 'a8000000-0000-4000-8000-0000000000a2';
    UPDATE public.profiles SET is_active = false WHERE id = 'a8000000-0000-4000-8000-0000000000a1';

    RAISE NOTICE 'LULUS 08: minimal satu ADMIN aktif selalu tersisa.';
END $$;

ROLLBACK;
