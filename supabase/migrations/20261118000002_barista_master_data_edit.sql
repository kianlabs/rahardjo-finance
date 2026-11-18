-- ==============================================================================
-- Rahardjo Coffee — Barista boleh edit master data dasar (betulkan salah ketik)
-- Migration: 20261118000002_barista_master_data_edit.sql
-- ==============================================================================
-- Keputusan Kyan (2026-11-18): barista HARUS BISA mengedit master data supaya
-- salah ketik bisa diperbaiki sendiri. Membalik arah G1 (b41f16a) yang membuat
-- Master Data read-only untuk barista.
--
-- Batasan doc 03 (TETAP):
--   * "Master Data unit conversions are Finance/ADMIN-controlled" -> konversi
--     satuan TETAP ADMIN-only (policy item_unit_conversions tidak disentuh).
--   * Batas pemakaian (monthly_usage_limit) + harga acuan (default_unit_cost)
--     TETAP ADMIN-only -> dijaga trigger trg_item_barista_restricted_columns
--     (pola yang sama dengan trg_profile_check_update di skema awal).
--   * DELETE master data tetap ditolak untuk semua peran (soft-delete via
--     is_active, seperti pola repo yang sudah ada).
--
-- Yang dibuka untuk BARISTA: INSERT + UPDATE pada categories, units, vendors,
-- items saja. Tidak ada tabel keuangan, konversi, usage limits, atau
-- shift_revenues yang dibuka.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. RLS: categories — BARISTA boleh INSERT + UPDATE
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "categories_insert" ON public.categories;
CREATE POLICY "categories_insert" ON public.categories
FOR INSERT TO authenticated
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "categories_update" ON public.categories;
CREATE POLICY "categories_update" ON public.categories
FOR UPDATE TO authenticated
USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'))
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

-- ------------------------------------------------------------------------------
-- 2. RLS: units — BARISTA boleh INSERT + UPDATE
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "units_insert" ON public.units;
CREATE POLICY "units_insert" ON public.units
FOR INSERT TO authenticated
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "units_update" ON public.units;
CREATE POLICY "units_update" ON public.units
FOR UPDATE TO authenticated
USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'))
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

-- ------------------------------------------------------------------------------
-- 3. RLS: vendors — BARISTA boleh INSERT + UPDATE
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "vendors_insert" ON public.vendors;
CREATE POLICY "vendors_insert" ON public.vendors
FOR INSERT TO authenticated
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "vendors_update" ON public.vendors;
CREATE POLICY "vendors_update" ON public.vendors
FOR UPDATE TO authenticated
USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'))
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

-- ------------------------------------------------------------------------------
-- 4. RLS: items — BARISTA boleh INSERT + UPDATE
--    (kolom keuangan dibatasi trigger di bawah, bukan policy — RLS tidak bisa
--    membedakan kolom; pola yang sama dengan check_profile_update()).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "items_insert" ON public.items;
CREATE POLICY "items_insert" ON public.items
FOR INSERT TO authenticated
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

DROP POLICY IF EXISTS "items_update" ON public.items;
CREATE POLICY "items_update" ON public.items
FOR UPDATE TO authenticated
USING (public.get_current_user_role() IN ('ADMIN', 'BARISTA'))
WITH CHECK (public.get_current_user_role() IN ('ADMIN', 'BARISTA'));

-- ------------------------------------------------------------------------------
-- 5. Trigger: BARISTA dilarang menyentuh kolom keuangan items
--    - INSERT: default_unit_cost harus 0 (default kolom), monthly_usage_limit
--      harus NULL (barista tidak boleh menetapkan keduanya).
--    - UPDATE: kedua kolom tidak boleh berubah dari nilai lama.
--    ADMIN tidak dibatasi. Peran lain sudah ditolak RLS sebelum trigger
--    relevan; trigger ini backstop untuk akses API langsung.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_item_barista_restricted_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'BARISTA' THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.default_unit_cost IS DISTINCT FROM 0 THEN
            RAISE EXCEPTION 'Akses ditolak: harga acuan hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
        IF NEW.monthly_usage_limit IS NOT NULL THEN
            RAISE EXCEPTION 'Akses ditolak: batas pemakaian hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
    ELSE
        IF NEW.default_unit_cost IS DISTINCT FROM OLD.default_unit_cost THEN
            RAISE EXCEPTION 'Akses ditolak: harga acuan hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
        IF NEW.monthly_usage_limit IS DISTINCT FROM OLD.monthly_usage_limit THEN
            RAISE EXCEPTION 'Akses ditolak: batas pemakaian hanya diubah Admin.' USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_item_barista_restricted_columns ON public.items;
CREATE TRIGGER trg_item_barista_restricted_columns
BEFORE INSERT OR UPDATE ON public.items
FOR EACH ROW EXECUTE FUNCTION public.check_item_barista_restricted_columns();
