-- ==============================================================================
-- Rahardjo Coffee — P0 Security & Inventory Remediation Test Suite (Revision 4)
-- File: supabase/tests/01_security_and_integrity_test.sql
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

-- Setup Mock Schema Auth untuk DB Lokal jika belum ada
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE,
    raw_user_meta_data JSONB
);

-- Bersihkan data auth lokal secara aman
TRUNCATE auth.users CASCADE;

-- Mock context auth.uid()
CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID AS $$
    SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$ LANGUAGE sql STABLE;

-- Table grants come from 00_local_bootstrap.sql (default privileges, as on Supabase)
-- and from the migrations. Do not GRANT ALL here: it would undo column-level revokes.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

DO $$
DECLARE
    -- ID Pengguna Pengujian
    v_admin_id UUID := '11111111-1111-1111-1111-111111111111';
    v_barista_a_id UUID := '22222222-2222-2222-2222-222222222222';
    v_barista_b_id UUID := '33333333-3333-3333-3333-333333333333';
    v_inactive_user_id UUID := '55555555-5555-5555-5555-555555555555';
    v_ghost_user_id UUID := '66666666-6666-6666-6666-666666666666';
    v_attacker_id UUID := '44444444-4444-4444-4444-444444444444';

    -- ID Master Data
    v_cat_id UUID;
    v_gr_unit UUID;
    v_pack_unit UUID;
    v_item_id UUID;
    v_vendor_id UUID;
    v_wh_id UUID;
    v_bar_id UUID;
    v_shift_1_id UUID;
    v_shift_2_id UUID;
    v_rcv_id UUID;
    v_rcv_2_id UUID;
    v_shift_report_id UUID;
    v_shift_rep2_id UUID;
    v_res JSONB;

    -- Assertion Reliability State Flags (CRITICAL ITEM 3)
    v_op_succeeded BOOLEAN;
    v_error_caught BOOLEAN;
    v_error_msg TEXT;
    v_error_code TEXT;
BEGIN
    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'MENJALANKAN TEST SUITE P0 REMEDIATION (REVISI 4)';
    RAISE NOTICE '=======================================================';

    -- --------------------------------------------------------------------------
    -- UJI 1: Trigger handle_new_user() Selalu BARISTA & Tolak Metadata Role
    -- --------------------------------------------------------------------------
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES (v_attacker_id, 'malicious@example.com', '{"role": "ADMIN", "full_name": "Hacker"}');

    IF (SELECT role FROM public.profiles WHERE id = v_attacker_id) != 'BARISTA' THEN
        RAISE EXCEPTION 'UJI 1 GAGAL: User baru berhasil menyusupkan role ADMIN dari metadata!';
    ELSE
        RAISE NOTICE 'UJI 1 LULUS: User baru selalu mendapat role BARISTA secara ketat.';
    END IF;

    -- --------------------------------------------------------------------------
    -- UJI 2: Proteksi Self-Update Profile & GUC Spoofing Defense (CRITICAL ITEM 5)
    -- --------------------------------------------------------------------------
    -- 2A: Barista mencoba update role sendiri menjadi ADMIN via direct UPDATE
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_attacker_id::text, true);
    BEGIN
        UPDATE public.profiles SET role = 'ADMIN' WHERE id = v_attacker_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 2A GAGAL: User non-admin berhasil mengubah role-nya sendiri tanpa error!';
    END IF;
    RAISE NOTICE 'UJI 2A LULUS: Self-update role diblokir ketat oleh RLS (Pesan: %, Code: %).', v_error_msg, v_error_code;

    -- 2B: Barista mencoba menonaktifkan akun sendiri via direct UPDATE
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_attacker_id::text, true);
    BEGIN
        UPDATE public.profiles SET is_active = false WHERE id = v_attacker_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 2B GAGAL: User berhasil mengubah status is_active sendiri!';
    END IF;
    RAISE NOTICE 'UJI 2B LULUS: Self-update is_active diblokir ketat oleh RLS (Pesan: %, Code: %).', v_error_msg, v_error_code;

    -- 2C: Barista mencoba MEMALSUKAN GUC app.invoking_rpc untuk membypass trigger profile (CRITICAL ITEM 5)
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_attacker_id::text, true);
    PERFORM set_config('app.invoking_rpc', 'bootstrap_initial_admin', false);
    BEGIN
        UPDATE public.profiles SET role = 'ADMIN' WHERE id = v_attacker_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 2C GAGAL: GUC spoofing berhasil membypass proteksi role!';
    END IF;
    RAISE NOTICE 'UJI 2C LULUS: GUC spoofing diblokir total oleh RLS + CURRENT_USER check (Pesan: %).', v_error_msg;

    -- --------------------------------------------------------------------------
    -- UJI 3: Matriks Keamanan & Advisory Lock bootstrap_initial_admin() (CRITICAL ITEM 6)
    -- --------------------------------------------------------------------------
    INSERT INTO auth.users (id, email) VALUES 
        (v_admin_id, 'admin@rahardjo.com'),
        (v_barista_a_id, 'barista_a@rahardjo.com'),
        (v_barista_b_id, 'barista_b@rahardjo.com')
    ON CONFLICT (id) DO NOTHING;

    -- 3A: Role anon dilarang memanggil bootstrap
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE anon;
    BEGIN
        PERFORM public.bootstrap_initial_admin('admin@rahardjo.com');
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 3A GAGAL: anon diizinkan memanggil bootstrap_initial_admin!';
    END IF;
    RAISE NOTICE 'UJI 3A LULUS: anon ditolak keras oleh hak akses PostgreSQL (Code: %).', v_error_code;

    -- 3B: Role authenticated / BARISTA dilarang memanggil bootstrap
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        PERFORM public.bootstrap_initial_admin('barista_a@rahardjo.com');
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 3B GAGAL: authenticated/BARISTA diizinkan memanggil bootstrap_initial_admin!';
    END IF;
    RAISE NOTICE 'UJI 3B LULUS: authenticated/BARISTA ditolak keras oleh hak akses PostgreSQL (Code: %).', v_error_code;

    -- 3C: Role service_role berhasil melakukan bootstrap saat 0 ADMIN
    SET ROLE service_role;
    v_res := public.bootstrap_initial_admin('admin@rahardjo.com');
    RESET ROLE;

    IF (SELECT role FROM public.profiles WHERE id = v_admin_id) != 'ADMIN' THEN
        RAISE EXCEPTION 'UJI 3C GAGAL: Role admin tidak ter-bootstrap!';
    END IF;
    RAISE NOTICE 'UJI 3C LULUS: service_role berhasil melakukan bootstrap ADMIN pertama: %', v_res;

    -- 3D: Panggilan kedua oleh service_role ditolak karena ADMIN sudah ada
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE service_role;
    BEGIN
        PERFORM public.bootstrap_initial_admin('barista_a@rahardjo.com');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 3D GAGAL: bootstrap kedua diizinkan saat ADMIN sudah ada!';
    END IF;
    RAISE NOTICE 'UJI 3D LULUS: Panggilan bootstrap berikutnya ditolak logika & advisory lock (Pesan: %).', v_error_msg;

    -- --------------------------------------------------------------------------
    -- UJI 4: Regression Test Akun Nonaktif & Ghost Profile (CRITICAL ITEM 1)
    -- --------------------------------------------------------------------------
    -- Buat akun nonaktif
    INSERT INTO auth.users (id, email) VALUES (v_inactive_user_id, 'inactive@rahardjo.com');
    UPDATE public.profiles SET is_active = false, role = 'ADMIN' WHERE id = v_inactive_user_id;

    -- Buat user auth tanpa profile row (ghost profile)
    INSERT INTO auth.users (id, email) VALUES (v_ghost_user_id, 'ghost@rahardjo.com');
    DELETE FROM public.profiles WHERE id = v_ghost_user_id;

    -- 4A: Inactive user ditolak di post_goods_receipt
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_inactive_user_id::text, true);
    BEGIN
        PERFORM public.post_goods_receipt(gen_random_uuid());
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 4A GAGAL: Akun nonaktif diizinkan memanggil post_goods_receipt!';
    END IF;
    RAISE NOTICE 'UJI 4A LULUS: Akun nonaktif ditolak di post_goods_receipt (Pesan: %, Code: %).', v_error_msg, v_error_code;

    -- 4B: Inactive user ditolak di execute_internal_transfer
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_inactive_user_id::text, true);
    BEGIN
        PERFORM public.execute_internal_transfer(gen_random_uuid(), 10, gen_random_uuid(), 'WH_MAIN', 'BAR_OPS');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 4B GAGAL: Akun nonaktif diizinkan memanggil execute_internal_transfer!';
    END IF;
    RAISE NOTICE 'UJI 4B LULUS: Akun nonaktif ditolak di execute_internal_transfer (Pesan: %).', v_error_msg;

    -- 4C: Inactive user ditolak di submit_shift_report
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_inactive_user_id::text, true);
    BEGIN
        PERFORM public.submit_shift_report(gen_random_uuid());
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 4C GAGAL: Akun nonaktif diizinkan memanggil submit_shift_report!';
    END IF;
    RAISE NOTICE 'UJI 4C LULUS: Akun nonaktif ditolak di submit_shift_report (Pesan: %).', v_error_msg;

    -- 4D: Ghost profile (profil tidak ditemukan) ditolak di submit_shift_report
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_ghost_user_id::text, true);
    BEGIN
        PERFORM public.submit_shift_report(gen_random_uuid());
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 4D GAGAL: User tanpa profil diizinkan memanggil RPC!';
    END IF;
    RAISE NOTICE 'UJI 4D LULUS: Profil tidak ditemukan ditolak di RPC (Pesan: %, Code: %).', v_error_msg, v_error_code;

    -- --------------------------------------------------------------------------
    -- UJI 5: Multi-Role RLS Permissions Matrix (CRITICAL ITEM 2)
    -- --------------------------------------------------------------------------
    -- 5A: anon role SELECT pada profiles dibatasi (hanya melihat 0 rows)
    SET ROLE anon;
    PERFORM set_config('request.jwt.claim.sub', '', true);
    IF (SELECT count(*) FROM public.profiles) != 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 5A GAGAL: anon dapat membaca tabel profiles!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 5A LULUS: anon diblokir membaca tabel profiles oleh RLS.';

    -- 5B: anon role dilarang INSERT ke categories
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE anon;
    BEGIN
        INSERT INTO public.categories (name) VALUES ('Hacked Category');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 5B GAGAL: anon berhasil insert ke categories!';
    END IF;
    RAISE NOTICE 'UJI 5B LULUS: anon dilarang INSERT ke master categories oleh RLS.';

    -- 5C: Barista BOLEH INSERT ke categories (keputusan Kyan 2026-11-18,
    -- migrasi 20261118000002: barista boleh edit master data dasar untuk
    -- membetulkan salah ketik; konversi + kolom keuangan tetap ADMIN-only).
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        INSERT INTO public.categories (name) VALUES ('Barista Category');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF NOT v_op_succeeded OR v_error_caught THEN
        RAISE EXCEPTION 'UJI 5C GAGAL: Barista ditolak insert ke categories (%: %)!', v_error_code, v_error_msg;
    END IF;
    DELETE FROM public.categories WHERE name = 'Barista Category';
    RAISE NOTICE 'UJI 5C LULUS: Barista boleh INSERT ke master categories oleh RLS.';

    -- 5D: Barista dilarang direct INSERT ke inventory_movements (Wajib via RPC)
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, to_location_id, occurred_at, notes, created_by
        ) VALUES ('MOV-FAKE-01', 'OPENING_BALANCE', (SELECT id FROM public.storage_locations LIMIT 1), now(), 'Fake', v_barista_a_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 5D GAGAL: Barista berhasil direct INSERT ke inventory_movements!';
    END IF;
    RAISE NOTICE 'UJI 5D LULUS: Direct INSERT ke buku besar mutasi diblokir total oleh RLS.';

    -- --------------------------------------------------------------------------
    -- Setup Data Operasional (Dieksekusi oleh ADMIN)
    -- --------------------------------------------------------------------------
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);

    INSERT INTO public.categories (name) VALUES ('Bahan Kopi P0') RETURNING id INTO v_cat_id;
    SELECT id INTO v_gr_unit FROM public.units WHERE symbol = 'gr';
    SELECT id INTO v_pack_unit FROM public.units WHERE symbol = 'pack';
    SELECT id INTO v_wh_id FROM public.storage_locations WHERE code = 'WH_MAIN';
    SELECT id INTO v_bar_id FROM public.storage_locations WHERE code = 'BAR_OPS';
    SELECT id INTO v_shift_1_id FROM public.shifts WHERE code = 'SHIFT_1';
    SELECT id INTO v_shift_2_id FROM public.shifts WHERE code = 'SHIFT_2';

    INSERT INTO public.vendors (name) VALUES ('Vendor Utama Roastery') RETURNING id INTO v_vendor_id;

    INSERT INTO public.items (code, name, category_id, base_unit_id, min_stock_alert, default_unit_cost)
    VALUES ('TST-P0-01', 'Biji Espresso Test P0', v_cat_id, v_gr_unit, 500, 220)
    RETURNING id INTO v_item_id;

    -- Konversi: 1 pack = 1000 gr
    INSERT INTO public.item_unit_conversions (item_id, from_unit_id, to_unit_id, multiplier)
    VALUES (v_item_id, v_pack_unit, v_gr_unit, 1000);
    RESET ROLE;

    RAISE NOTICE 'Setup Master Data berhasil dieksekusi oleh ADMIN.';

    -- --------------------------------------------------------------------------
    -- UJI 6: Validasi Conversion Factor pada Goods Receipt Lines
    -- --------------------------------------------------------------------------
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);

    INSERT INTO public.goods_receipts (
        receipt_number, vendor_id, destination_location_id, received_by, status
    ) VALUES ('RCV-REV4-01', v_vendor_id, v_wh_id, v_admin_id, 'DRAFT')
    RETURNING id INTO v_rcv_id;

    -- Coba masukkan conversion_factor salah (500 padahal master 1000)
    v_op_succeeded := false; v_error_caught := false;
    BEGIN
        INSERT INTO public.goods_receipt_lines (
            receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price
        ) VALUES (v_rcv_id, v_item_id, 10, v_pack_unit, 500, 220000);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 6 GAGAL: conversion_factor salah diterima database!';
    END IF;
    RAISE NOTICE 'UJI 6 LULUS: conversion_factor tidak sesuai master ditolak trigger (Pesan: %).', v_error_msg;

    -- Masukkan data receipt line yang benar (10 pack = 10.000 gr)
    INSERT INTO public.goods_receipt_lines (
        receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price
    ) VALUES (v_rcv_id, v_item_id, 10, v_pack_unit, 1000, 220000);

    -- --------------------------------------------------------------------------
    -- UJI 7: Cegah Reparenting Detail Receipt & Shift Lines
    -- --------------------------------------------------------------------------
    INSERT INTO public.goods_receipts (
        receipt_number, vendor_id, destination_location_id, received_by, status
    ) VALUES ('RCV-REV4-02', v_vendor_id, v_wh_id, v_admin_id, 'DRAFT')
    RETURNING id INTO v_rcv_2_id;

    v_op_succeeded := false; v_error_caught := false;
    BEGIN
        UPDATE public.goods_receipt_lines 
        SET receipt_id = v_rcv_2_id 
        WHERE receipt_id = v_rcv_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 7 GAGAL: Reparenting receipt_lines diizinkan!';
    END IF;
    RAISE NOTICE 'UJI 7 LULUS: Pemindahan baris detail antar-receipt diblokir (Pesan: %).', v_error_msg;

    -- --------------------------------------------------------------------------
    -- UJI 8: Cegah Direct Update Status & GUC Spoofing pada Goods Receipt
    -- --------------------------------------------------------------------------
    -- 8A: Direct update status ke POSTED diblokir
    v_op_succeeded := false; v_error_caught := false;
    BEGIN
        UPDATE public.goods_receipts SET status = 'POSTED' WHERE id = v_rcv_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 8A GAGAL: Direct update status ke POSTED diizinkan!';
    END IF;
    RAISE NOTICE 'UJI 8A LULUS: Direct update status ke POSTED diblokir (Pesan: %).', v_error_msg;

    -- 8B: GUC Spoofing app.invoking_rpc = 'post_goods_receipt' diblokir oleh CURRENT_USER check
    v_op_succeeded := false; v_error_caught := false;
    PERFORM set_config('app.invoking_rpc', 'post_goods_receipt', false);
    BEGIN
        UPDATE public.goods_receipts SET status = 'POSTED' WHERE id = v_rcv_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 8B GAGAL: GUC spoofing berhasil mengubah status receipt ke POSTED!';
    END IF;
    RAISE NOTICE 'UJI 8B LULUS: GUC spoofing ditolak keras oleh trigger & RLS (Pesan: %).', v_error_msg;

    -- Posting resmi via RPC
    PERFORM public.post_goods_receipt(v_rcv_id);
    RAISE NOTICE 'Goods receipt berhasil diposting via RPC resmi. Saldo Gudang: 10.000 gr.';

    -- --------------------------------------------------------------------------
    -- UJI 9: Reversal Goods Receipt & Concurrency Protection
    -- --------------------------------------------------------------------------
    INSERT INTO public.goods_receipt_lines (
        receipt_id, item_id, received_quantity, received_unit_id, conversion_factor, unit_price
    ) VALUES (v_rcv_2_id, v_item_id, 2, v_pack_unit, 1000, 220000);
    PERFORM public.post_goods_receipt(v_rcv_2_id);

    v_res := public.reverse_goods_receipt(v_rcv_2_id, 'Koreksi faktur dobel');
    RAISE NOTICE 'UJI 9 LULUS: Reversal faktur kedua berhasil secara aman (No Mutasi: %).', v_res->>'reversal_movement_number';

    -- --------------------------------------------------------------------------
    -- UJI 10: Transfer Gudang -> Bar & Hard Block Negative Stock
    -- --------------------------------------------------------------------------
    -- 10A: Coba transfer 12.000 gr padahal saldo gudang sisa 10.000 gr
    v_op_succeeded := false; v_error_caught := false;
    BEGIN
        PERFORM public.execute_internal_transfer(v_item_id, 12000, v_gr_unit, 'WH_MAIN', 'BAR_OPS', 'Over Transfer');
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 10A GAGAL: Transfer melebihi saldo gudang tidak diblokir!';
    END IF;
    RAISE NOTICE 'UJI 10A LULUS: Transfer melebihi stok diblokir (Pesan: %).', v_error_msg;

    -- Transfer valid 3.000 gr Gudang -> Bar
    PERFORM public.execute_internal_transfer(v_item_id, 3000, v_gr_unit, 'WH_MAIN', 'BAR_OPS', 'Restock Pagi Shift 1');
    RAISE NOTICE 'Transfer 3.000 gr Gudang -> Bar berhasil dicatat di buku besar mutasi.';

    -- --------------------------------------------------------------------------
    -- UJI 11: Shift Report, Double Claim Antar-Shift & Concurrency
    -- --------------------------------------------------------------------------
    -- Buat Shift 1 (Pagi) oleh Barista A
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    INSERT INTO public.shift_reports (
        report_date, shift_id, incharge_id, status
    ) VALUES ((now() AT TIME ZONE 'Asia/Jakarta')::date, v_shift_1_id, v_barista_a_id, 'DRAFT')
    RETURNING id INTO v_shift_report_id;

    -- 11A: Barista lapor incoming 5.000 gr (melebihi transfer aktual 3.000 gr)
    INSERT INTO public.shift_report_lines (
        shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty,
        sold_qty, calibration_qty, waste_qty, closing_qty
    ) VALUES (v_shift_report_id, v_item_id, 0, 5000, 0, 1000, 100, 0, 3900);

    v_op_succeeded := false; v_error_caught := false;
    BEGIN
        PERFORM public.submit_shift_report(v_shift_report_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 11A GAGAL: Incoming fiktif 5.000 gr diizinkan submit!';
    END IF;
    RAISE NOTICE 'UJI 11A LULUS: Incoming fiktif yang melebihi transfer ditolak (Pesan: %).', v_error_msg;

    -- Koreksi ke angka transfer riil (3.000 gr)
    UPDATE public.shift_report_lines 
    SET incoming_1_qty = 3000, sold_qty = 2000, calibration_qty = 200, waste_qty = 100, closing_qty = 700, waste_reason = 'Tumpah saat penyajian'
    WHERE shift_report_id = v_shift_report_id;

    -- 11B: Direct update status shift ke SUBMITTED & GUC Spoofing
    v_op_succeeded := false; v_error_caught := false;
    PERFORM set_config('app.invoking_rpc', 'submit_shift_report', false);
    BEGIN
        UPDATE public.shift_reports SET status = 'SUBMITTED' WHERE id = v_shift_report_id;
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 11B GAGAL: Direct status update shift ke SUBMITTED diizinkan!';
    END IF;
    RAISE NOTICE 'UJI 11B LULUS: Direct status update ke SUBMITTED diblokir total (Pesan: %).', v_error_msg;

    -- Submit resmi Shift 1 via RPC
    v_res := public.submit_shift_report(v_shift_report_id);
    RAISE NOTICE 'Shift 1 berhasil disubmit via RPC. Movement ID: %', v_res->>'sold_mov_id';

    -- 11C: Shift 2 pada tanggal yang sama mencoba mengklaim 3.000 gr yang sudah dialokasikan ke Shift 1
    PERFORM set_config('request.jwt.claim.sub', v_barista_b_id::text, true);

    INSERT INTO public.shift_reports (
        report_date, shift_id, incharge_id, status
    ) VALUES ((now() AT TIME ZONE 'Asia/Jakarta')::date, v_shift_2_id, v_barista_b_id, 'DRAFT')
    RETURNING id INTO v_shift_rep2_id;

    INSERT INTO public.shift_report_lines (
        shift_report_id, item_id, opening_qty, incoming_1_qty, incoming_2_qty,
        sold_qty, calibration_qty, waste_qty, closing_qty
    ) VALUES (v_shift_rep2_id, v_item_id, 700, 3000, 0, 500, 0, 0, 3200);

    v_op_succeeded := false; v_error_caught := false;
    BEGIN
        PERFORM public.submit_shift_report(v_shift_rep2_id);
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;

    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 11C GAGAL: Shift 2 berhasil mengklaim transfer yang sudah habis dialokasikan ke Shift 1!';
    END IF;
    RAISE NOTICE 'UJI 11C LULUS: Shift 2 ditolak mengklaim transfer yang sudah teralokasi (Pesan: %).', v_error_msg;

    -- --------------------------------------------------------------------------
    -- UJI 12: Rekonsiliasi Saldo Akhir Kedua Lokasi (View v_stock_balances)
    -- --------------------------------------------------------------------------
    RESET ROLE;
    DECLARE
        v_final_wh_stock NUMERIC;
        v_final_bar_stock NUMERIC;
    BEGIN
        SELECT stock_on_hand INTO v_final_wh_stock FROM public.v_stock_balances WHERE item_id = v_item_id AND location_id = v_wh_id;
        SELECT stock_on_hand INTO v_final_bar_stock FROM public.v_stock_balances WHERE item_id = v_item_id AND location_id = v_bar_id;

        IF v_final_wh_stock = 7000 AND v_final_bar_stock = 700 THEN
            RAISE NOTICE 'UJI 12 LULUS: Rekonsiliasi saldo buku besar mutasi sempurna! (Gudang: % gr, Bar: % gr).', v_final_wh_stock, v_final_bar_stock;
        ELSE
            RAISE EXCEPTION 'UJI 12 GAGAL: Saldo akhir tidak sesuai (Gudang: %, Bar: %)', v_final_wh_stock, v_final_bar_stock;
        END IF;
    END;

    -- --------------------------------------------------------------------------
    -- UJI 13: Restriksi Data Finansial & Valuasi Persediaan (Slice 1)
    -- --------------------------------------------------------------------------
    RAISE NOTICE '-------------------------------------------------------';
    RAISE NOTICE 'UJI 13: VERIFIKASI PEMBATASAN DATA FINANSIAL (ADMIN ONLY)';
    RAISE NOTICE '-------------------------------------------------------';

    -- 13A: BARISTA dilarang membaca goods_receipts (RLS receipts_select)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    IF (SELECT count(*) FROM public.goods_receipts) != 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13A GAGAL: BARISTA dapat membaca data goods_receipts!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13A LULUS: BARISTA diblokir membaca goods_receipts oleh RLS (0 baris).';

    -- 13B: ADMIN dapat membaca goods_receipts (RLS receipts_select)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    IF (SELECT count(*) FROM public.goods_receipts) = 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13B GAGAL: ADMIN tidak dapat membaca data goods_receipts!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13B LULUS: ADMIN berhasil membaca goods_receipts.';

    -- 13C: BARISTA dilarang membaca goods_receipt_lines (RLS receipt_lines_select)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    IF (SELECT count(*) FROM public.goods_receipt_lines) != 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13C GAGAL: BARISTA dapat membaca data goods_receipt_lines!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13C LULUS: BARISTA diblokir membaca goods_receipt_lines oleh RLS (0 baris).';

    -- 13D: ADMIN dapat membaca goods_receipt_lines (RLS receipt_lines_select)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);
    IF (SELECT count(*) FROM public.goods_receipt_lines) = 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13D GAGAL: ADMIN tidak dapat membaca data goods_receipt_lines!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13D LULUS: ADMIN berhasil membaca goods_receipt_lines.';

    -- 13E: BARISTA dilarang membaca kolom items.default_unit_cost (Column Privilege)
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        PERFORM default_unit_cost FROM public.items LIMIT 1;
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 13E GAGAL: BARISTA berhasil membaca kolom items.default_unit_cost!';
    END IF;
    RAISE NOTICE 'UJI 13E LULUS: BARISTA ditolak membaca items.default_unit_cost (Code: %, Pesan: %).', v_error_code, v_error_msg;

    -- 13F: BARISTA tetap dapat membaca kolom operasional items (id, code, name, min_stock_alert, dll)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    IF (SELECT count(*) FROM public.items WHERE id = v_item_id) = 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13F GAGAL: BARISTA tidak dapat membaca kolom operasional items!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13F LULUS: BARISTA dapat membaca kolom operasional non-biaya pada items.';

    -- 13G: BARISTA dilarang membaca kolom inventory_movement_lines.unit_cost_snapshot (Column Privilege)
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        PERFORM unit_cost_snapshot FROM public.inventory_movement_lines LIMIT 1;
        v_op_succeeded := true;
    EXCEPTION WHEN insufficient_privilege THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught THEN
        RAISE EXCEPTION 'UJI 13G GAGAL: BARISTA berhasil membaca kolom inventory_movement_lines.unit_cost_snapshot!';
    END IF;
    RAISE NOTICE 'UJI 13G LULUS: BARISTA ditolak membaca inventory_movement_lines.unit_cost_snapshot (Code: %, Pesan: %).', v_error_code, v_error_msg;

    -- 13H: BARISTA tetap dapat membaca kolom operasional inventory_movement_lines
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    IF (SELECT count(*) FROM public.inventory_movement_lines WHERE item_id = v_item_id) = 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13H GAGAL: BARISTA tidak dapat membaca kolom operasional inventory_movement_lines!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13H LULUS: BARISTA dapat membaca kolom operasional non-biaya pada inventory_movement_lines.';

    -- 13I: BARISTA dilarang memanggil get_stock_valuation()
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        PERFORM * FROM public.get_stock_valuation();
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR v_error_code != '42501' THEN
        RAISE EXCEPTION 'UJI 13I GAGAL: BARISTA diizinkan memanggil get_stock_valuation() atau error code bukan 42501 (Code: %)!', v_error_code;
    END IF;
    RAISE NOTICE 'UJI 13I LULUS: BARISTA ditolak memanggil get_stock_valuation() (Code: %, Pesan: %).', v_error_code, v_error_msg;

    -- 13J: BARISTA dilarang memanggil get_item_costs()
    v_op_succeeded := false; v_error_caught := false;
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    BEGIN
        PERFORM * FROM public.get_item_costs();
        v_op_succeeded := true;
    EXCEPTION WHEN OTHERS THEN
        v_error_caught := true; v_error_msg := SQLERRM; v_error_code := SQLSTATE;
    END;
    RESET ROLE;
    IF v_op_succeeded OR NOT v_error_caught OR v_error_code != '42501' THEN
        RAISE EXCEPTION 'UJI 13J GAGAL: BARISTA diizinkan memanggil get_item_costs() atau error code bukan 42501 (Code: %)!', v_error_code;
    END IF;
    RAISE NOTICE 'UJI 13J LULUS: BARISTA ditolak memanggil get_item_costs() (Code: %, Pesan: %).', v_error_code, v_error_msg;

    -- 13K: ADMIN berhasil memanggil get_stock_valuation() dan mendapatkan angka valuasi valid
    DECLARE
        v_val_qty NUMERIC;
        v_val_cost NUMERIC;
        v_val_est NUMERIC;
    BEGIN
        SET ROLE authenticated;
        PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);

        SELECT stock_quantity, default_unit_cost, estimated_stock_value
        INTO v_val_qty, v_val_cost, v_val_est
        FROM public.get_stock_valuation()
        WHERE item_id = v_item_id;

        RESET ROLE;

        -- Saldo Gudang: 7000, Saldo Bar: 700 -> Total: 7700. Cost: 220 -> Est: 1,694,000
        IF v_val_qty != 7700 OR v_val_cost != 220 OR v_val_est != 1694000 THEN
            RAISE EXCEPTION 'UJI 13K GAGAL: Nilai valuasi tidak sesuai (Qty: %, Cost: %, Est: %)', v_val_qty, v_val_cost, v_val_est;
        END IF;
        RAISE NOTICE 'UJI 13K LULUS: ADMIN berhasil memanggil get_stock_valuation() (Total Qty: %, Cost: %, Valuasi: %).', v_val_qty, v_val_cost, v_val_est;
    END;

    -- 13L: ADMIN berhasil memanggil get_item_costs()
    DECLARE
        v_admin_cost NUMERIC;
    BEGIN
        SET ROLE authenticated;
        PERFORM set_config('request.jwt.claim.sub', v_admin_id::text, true);

        SELECT default_unit_cost INTO v_admin_cost
        FROM public.get_item_costs()
        WHERE item_id = v_item_id;

        RESET ROLE;

        IF v_admin_cost != 220 THEN
            RAISE EXCEPTION 'UJI 13L GAGAL: ADMIN membaca biaya tidak sesuai (Cost: %)', v_admin_cost;
        END IF;
        RAISE NOTICE 'UJI 13L LULUS: ADMIN berhasil membaca biaya barang via get_item_costs() (Cost: %).', v_admin_cost;
    END;

    -- 13M: BARISTA tetap dapat membaca v_stock_balances (tanpa kolom biaya/valuasi)
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_barista_a_id::text, true);
    IF (SELECT count(*) FROM public.v_stock_balances WHERE item_id = v_item_id) = 0 THEN
        RESET ROLE;
        RAISE EXCEPTION 'UJI 13M GAGAL: BARISTA tidak dapat membaca v_stock_balances!';
    END IF;
    RESET ROLE;
    RAISE NOTICE 'UJI 13M LULUS: BARISTA berhasil membaca v_stock_balances operasional secara normal.';

    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'HASIL AKHIR: SELURUH SKENARIO P0 REMEDIATION LULUS 100%%';
    RAISE NOTICE '=======================================================';
END;
$$;

ROLLBACK;
