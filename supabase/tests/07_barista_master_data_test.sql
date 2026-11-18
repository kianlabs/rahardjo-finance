-- ==============================================================================
-- Rahardjo Coffee — Barista Master Data Edit Test Suite (G1 dibalik)
-- File: supabase/tests/07_barista_master_data_test.sql
-- Tests for 20261118000002_barista_master_data_edit.sql
-- Local disposable Postgres only. Run after 00_local_bootstrap.sql and all
-- migrations, in the same psql session as tests 01-06.
-- ==============================================================================
-- Keputusan Kyan (2026-11-18): barista HARUS BISA mengedit master data dasar
-- (kategori, satuan, vendor, item) untuk membetulkan salah ketik.
-- Batasan doc 03 yang TETAP: konversi satuan ADMIN-only; harga acuan +
-- batas pemakaian item ADMIN-only (dijaga trigger).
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
    IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'vault') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud! DILARANG KERAS menjalankan test di database remote!';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'vault' AND tablename = 'secrets') THEN
        RAISE EXCEPTION 'SAFETY GUARD TRIGGERED: Terdeteksi skema vault Supabase Cloud! DILARANG KERAS menjalankan test di database remote!';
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
    v_admin UUID := 'cccccccc-0000-0000-0000-000000000001';
    v_b1 UUID := 'cccccccc-0000-0000-0000-000000000002';
    v_cat UUID; v_unit_gr UUID; v_unit_kg UUID; v_item UUID; v_item_b UUID; v_vendor UUID; v_conv UUID;
    v_count INT; v_val NUMERIC;
BEGIN
    -- Seed users (trigger handle_new_user membuat profiles sebagai BARISTA).
    INSERT INTO auth.users (id, email) VALUES
        (v_admin, 't7-admin@test.local'), (v_b1, 't7-b1@test.local');
    UPDATE public.profiles SET role = 'ADMIN' WHERE id = v_admin;

    -- Seed data bisnis minimal.
    INSERT INTO public.categories (name) VALUES ('C7 Kategori') RETURNING id INTO v_cat;
    SELECT id INTO v_unit_gr FROM public.units WHERE symbol = 'gr';
    INSERT INTO public.units (name, symbol) VALUES ('Kilogram', 'kg') RETURNING id INTO v_unit_kg;
    INSERT INTO public.vendors (name) VALUES ('C7 Vendor') RETURNING id INTO v_vendor;
    INSERT INTO public.items (code, name, category_id, base_unit_id, monthly_usage_limit, default_unit_cost)
    VALUES ('C7-01', 'C7 Item', v_cat, v_unit_gr, 1000, 220) RETURNING id INTO v_item;
    INSERT INTO public.item_unit_conversions (item_id, from_unit_id, to_unit_id, multiplier)
    VALUES (v_item, v_unit_kg, v_unit_gr, 1000) RETURNING id INTO v_conv;

    -- ==========================================================================
    -- BARISTA boleh INSERT + UPDATE master data dasar
    -- ==========================================================================
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);

    -- C1: barista INSERT kategori.
    INSERT INTO public.categories (name) VALUES ('C7 Kategori Barista');
    RAISE NOTICE 'C1 LULUS: barista INSERT kategori';

    -- C2: barista UPDATE nama kategori (betulkan salah ketik).
    UPDATE public.categories SET name = 'C7 Kategori Terkoreksi' WHERE id = v_cat;
    SELECT count(*) INTO v_count FROM public.categories WHERE id = v_cat AND name = 'C7 Kategori Terkoreksi';
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C2 GAGAL: update nama kategori barista tidak tersimpan';
    END IF;
    RAISE NOTICE 'C2 LULUS: barista UPDATE nama kategori';

    -- C3: barista INSERT + UPDATE satuan.
    INSERT INTO public.units (name, symbol) VALUES ('Liter', 'L');
    UPDATE public.units SET symbol = 'ltr' WHERE symbol = 'L';
    RAISE NOTICE 'C3 LULUS: barista INSERT + UPDATE satuan';

    -- C4: barista INSERT + UPDATE vendor.
    INSERT INTO public.vendors (name, phone) VALUES ('C7 Vendor Barista', '0812');
    UPDATE public.vendors SET phone = '0813' WHERE id = v_vendor;
    RAISE NOTICE 'C4 LULUS: barista INSERT + UPDATE vendor';

    -- C5: barista INSERT item (kolom dasar saja) -> harga 0, batas NULL.
    -- Catatan: default_unit_cost TIDAK bisa dibaca barista (column-level
    -- REVOKE, migrasi 20261116000001) — diverifikasi sebagai postgres di C5b.
    INSERT INTO public.items (code, name, category_id, base_unit_id, min_stock_alert)
    VALUES ('C7-02', 'C7 Item Barista', v_cat, v_unit_gr, 5) RETURNING id INTO v_item_b;
    SELECT count(id) INTO v_count FROM public.items WHERE code = 'C7-02' AND monthly_usage_limit IS NULL;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C5 GAGAL: item barista harus punya batas pemakaian NULL';
    END IF;
    RAISE NOTICE 'C5 LULUS: barista INSERT item (batas NULL)';
    RESET ROLE;

    -- C5b: sebagai postgres, item barista harus punya harga acuan 0.
    SELECT default_unit_cost INTO v_val FROM public.items WHERE code = 'C7-02';
    IF v_val IS DISTINCT FROM 0 THEN
        RAISE EXCEPTION 'C5b GAGAL: item barista harus punya harga acuan 0, dapat %', v_val;
    END IF;
    RAISE NOTICE 'C5b LULUS: item barista punya harga acuan 0';
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);

    -- C6: barista UPDATE nama + stok minimum item (betulkan salah ketik).
    UPDATE public.items SET name = 'C7 Item Terkoreksi', min_stock_alert = 10 WHERE id = v_item;
    SELECT count(id) INTO v_count FROM public.items WHERE id = v_item AND name = 'C7 Item Terkoreksi' AND min_stock_alert = 10;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C6 GAGAL: update item barista tidak tersimpan';
    END IF;
    RAISE NOTICE 'C6 LULUS: barista UPDATE item (nama + stok minimum)';

    -- C7: barista DITOLAK mengubah batas pemakaian item (trigger, 42501).
    PERFORM pg_temp.expect_error(
        format('UPDATE public.items SET monthly_usage_limit = 2000 WHERE id = %L', v_item),
        '42501', 'C7 (barista ubah batas pemakaian)');

    -- C8: barista DITOLAK mengubah harga acuan item (trigger, 42501).
    PERFORM pg_temp.expect_error(
        format('UPDATE public.items SET default_unit_cost = 999 WHERE id = %L', v_item),
        '42501', 'C8 (barista ubah harga acuan)');

    -- C9: barista DITOLAK INSERT item dengan batas pemakaian (trigger, 42501).
    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.items (code, name, category_id, base_unit_id, monthly_usage_limit) VALUES (%L, %L, %L, %L, 500)',
            'C7-03', 'C7 Item Batas', v_cat, v_unit_gr),
        '42501', 'C9 (barista INSERT item dengan batas pemakaian)');

    -- C10: barista DITOLAK INSERT item dengan harga acuan (trigger, 42501).
    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.items (code, name, category_id, base_unit_id, default_unit_cost) VALUES (%L, %L, %L, %L, 500)',
            'C7-04', 'C7 Item Harga', v_cat, v_unit_gr),
        '42501', 'C10 (barista INSERT item dengan harga acuan)');

    -- C11: barista DITOLAK INSERT konversi satuan (RLS ADMIN-only, 42501).
    PERFORM pg_temp.expect_error(
        format('INSERT INTO public.item_unit_conversions (item_id, from_unit_id, to_unit_id, multiplier) VALUES (%L, %L, %L, 500)',
            v_item, v_unit_kg, v_unit_gr),
        '42501', 'C11 (barista INSERT konversi)');

    -- C12: barista DITOLAK UPDATE konversi satuan (RLS ADMIN-only).
    -- Catatan: RLS USING pada UPDATE tidak melempar error — baris yang tidak
    -- terlihat policy dilewati diam-diam (0 baris berubah). Jadi yang
    -- diassert: multiplier TIDAK berubah.
    UPDATE public.item_unit_conversions SET multiplier = 2000 WHERE id = v_conv;
    SELECT count(id) INTO v_count FROM public.item_unit_conversions WHERE id = v_conv AND multiplier = 1000;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C12 GAGAL: barista berhasil mengubah konversi satuan';
    END IF;
    RAISE NOTICE 'C12 LULUS: barista UPDATE konversi ditolak RLS (0 baris berubah)';

    -- C13: barista DITOLAK DELETE kategori (RLS USING false — sama: 0 baris).
    DELETE FROM public.categories WHERE id = v_cat;
    SELECT count(id) INTO v_count FROM public.categories WHERE id = v_cat;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C13 GAGAL: barista berhasil menghapus kategori';
    END IF;
    RAISE NOTICE 'C13 LULUS: barista DELETE kategori ditolak RLS (0 baris berubah)';

    -- C14: barista boleh toggle aktif/nonaktif item + vendor (soft-delete repo).
    UPDATE public.items SET is_active = false WHERE id = v_item;
    UPDATE public.items SET is_active = true WHERE id = v_item;
    UPDATE public.vendors SET is_active = false WHERE id = v_vendor;
    UPDATE public.vendors SET is_active = true WHERE id = v_vendor;
    RAISE NOTICE 'C14 LULUS: barista toggle is_active item + vendor';

    -- C15: barista DITOLAK SELECT kolom harga acuan (column-level, 42501).
    PERFORM pg_temp.expect_error(
        'SELECT default_unit_cost FROM public.items',
        '42501', 'C15 (barista SELECT default_unit_cost)');
    RESET ROLE;

    -- ==========================================================================
    -- ADMIN tetap bisa semuanya
    -- ==========================================================================
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

    -- C16: admin UPDATE batas pemakaian + harga acuan item.
    -- Catatan: default_unit_cost tidak bisa dibaca role authenticated
    -- (column-level REVOKE) — diverifikasi sebagai postgres di C16b.
    UPDATE public.items SET monthly_usage_limit = 3000, default_unit_cost = 250 WHERE id = v_item;
    SELECT count(id) INTO v_count FROM public.items WHERE id = v_item AND monthly_usage_limit = 3000;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C16 GAGAL: update batas pemakaian item admin tidak tersimpan';
    END IF;
    RAISE NOTICE 'C16 LULUS: admin UPDATE batas pemakaian item';
    RESET ROLE;
    SELECT default_unit_cost INTO v_val FROM public.items WHERE id = v_item;
    IF v_val IS DISTINCT FROM 250 THEN
        RAISE EXCEPTION 'C16b GAGAL: update harga acuan item admin tidak tersimpan, dapat %', v_val;
    END IF;
    RAISE NOTICE 'C16b LULUS: admin UPDATE harga acuan item';
    SET ROLE authenticated;
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);

    -- C17: admin INSERT + UPDATE konversi satuan.
    INSERT INTO public.item_unit_conversions (item_id, from_unit_id, to_unit_id, multiplier)
    VALUES (v_item_b, v_unit_kg, v_unit_gr, 1000);
    UPDATE public.item_unit_conversions SET multiplier = 1500 WHERE id = v_conv;
    SELECT count(id) INTO v_count FROM public.item_unit_conversions WHERE id = v_conv AND multiplier = 1500;
    IF v_count <> 1 THEN
        RAISE EXCEPTION 'C17 GAGAL: update konversi admin tidak tersimpan';
    END IF;
    RAISE NOTICE 'C17 LULUS: admin INSERT + UPDATE konversi';

    -- C18: barista tetap bisa SELECT master data (kolom yang diizinkan).
    PERFORM set_config('request.jwt.claim.sub', v_b1::text, true);
    SELECT count(id) INTO v_count FROM public.items;
    IF v_count < 2 THEN
        RAISE EXCEPTION 'C18 GAGAL: barista hanya melihat % baris items (harus >= 2)', v_count;
    END IF;
    SELECT count(*) INTO v_count FROM public.categories;
    IF v_count < 2 THEN
        RAISE EXCEPTION 'C18 GAGAL: barista hanya melihat % baris categories (harus >= 2)', v_count;
    END IF;
    RESET ROLE;
    RAISE NOTICE 'C18 LULUS: barista SELECT master data (kolom diizinkan)';

    RAISE NOTICE 'HASIL AKHIR 07: SEMUA UJI BARISTA MASTER DATA LULUS';
END $$;

ROLLBACK;
