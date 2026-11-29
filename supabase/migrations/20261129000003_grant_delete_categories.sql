-- ==============================================================================
-- Rahardjo Coffee — Izin Hapus (DELETE) untuk Semua Fitur Input (ADMIN-only)
-- Migration: 20261129000003_grant_delete_categories.sql
--
-- Memberikan GRANT DELETE level tabel dan RLS policy FOR DELETE (ADMIN-only)
-- untuk seluruh tabel input:
-- 1. Master Data: categories, units, items, vendors, item_unit_conversions
-- 2. Keuangan: expense_categories, budget_lines, purchases, purchase_lines, payments
-- 3. Gudang (khusus DRAFT): goods_receipts, goods_receipt_lines, stocktakes, stocktake_lines
--
-- Integritas data tetap dijaga oleh:
-- - RLS ADMIN-only (Barista tetap ditolak)
-- - Foreign key ON DELETE RESTRICT pada tabel referensi (menolak hapus jika masih dipakai)
-- - Trigger immutability pada dokumen gudang yang sudah POSTED
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Master Data (ADMIN-only, dilindungi FK RESTRICT)
-- ------------------------------------------------------------------------------
GRANT DELETE ON public.categories TO authenticated;
GRANT DELETE ON public.units TO authenticated;
GRANT DELETE ON public.items TO authenticated;
GRANT DELETE ON public.vendors TO authenticated;
GRANT DELETE ON public.item_unit_conversions TO authenticated;

DROP POLICY IF EXISTS "categories_delete" ON public.categories;
CREATE POLICY "categories_delete" ON public.categories
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "units_delete" ON public.units;
CREATE POLICY "units_delete" ON public.units
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "items_delete" ON public.items;
CREATE POLICY "items_delete" ON public.items
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "vendors_delete" ON public.vendors;
CREATE POLICY "vendors_delete" ON public.vendors
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "conversions_delete" ON public.item_unit_conversions;
CREATE POLICY "conversions_delete" ON public.item_unit_conversions
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

-- ------------------------------------------------------------------------------
-- 2. Keuangan: Kategori Pengeluaran, Budget, Pembelian (ADMIN-only)
-- ------------------------------------------------------------------------------
GRANT DELETE ON public.expense_categories TO authenticated;
GRANT DELETE ON public.budget_lines TO authenticated;
GRANT DELETE ON public.purchases TO authenticated;
GRANT DELETE ON public.purchase_lines TO authenticated;
GRANT DELETE ON public.payments TO authenticated;

DROP POLICY IF EXISTS "expense_categories_delete_admin" ON public.expense_categories;
CREATE POLICY "expense_categories_delete_admin" ON public.expense_categories
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "budget_lines_delete_admin" ON public.budget_lines;
CREATE POLICY "budget_lines_delete_admin" ON public.budget_lines
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "purchases_delete_admin" ON public.purchases;
CREATE POLICY "purchases_delete_admin" ON public.purchases
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "purchase_lines_delete_admin" ON public.purchase_lines;
CREATE POLICY "purchase_lines_delete_admin" ON public.purchase_lines
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "payments_delete_admin" ON public.payments;
CREATE POLICY "payments_delete_admin" ON public.payments
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

-- ------------------------------------------------------------------------------
-- 3. Gudang: Penerimaan Barang & Stok Opname (Khusus DRAFT, ADMIN-only)
-- ------------------------------------------------------------------------------
GRANT DELETE ON public.goods_receipts TO authenticated;
GRANT DELETE ON public.goods_receipt_lines TO authenticated;
GRANT DELETE ON public.stocktakes TO authenticated;
GRANT DELETE ON public.stocktake_lines TO authenticated;

CREATE OR REPLACE FUNCTION public.check_stocktake_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status IS DISTINCT FROM 'DRAFT' THEN
            RAISE EXCEPTION 'Stok opname berstatus % tidak boleh dihapus.', OLD.status USING ERRCODE = '42501';
        END IF;
        RETURN OLD;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status IS DISTINCT FROM 'DRAFT' OR NEW.posted_at IS NOT NULL THEN
            RAISE EXCEPTION 'Stok opname baru harus berstatus DRAFT.' USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    IF OLD.created_by IS DISTINCT FROM NEW.created_by THEN
        RAISE EXCEPTION 'Pembuat stok opname tidak dapat diubah.' USING ERRCODE = '42501';
    END IF;

    IF OLD.status = 'DRAFT' AND NEW.status = 'POSTED' THEN
        IF CURRENT_USER NOT IN ('postgres', 'supabase_admin')
           OR current_setting('app.invoking_rpc', true) IS DISTINCT FROM 'post_stocktake' THEN
            RAISE EXCEPTION 'Status stok opname hanya dapat diubah ke POSTED melalui fungsi post_stocktake().' USING ERRCODE = '42501';
        END IF;
    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
        RAISE EXCEPTION 'Perubahan status stok opname dari % ke % tidak diizinkan.', OLD.status, NEW.status USING ERRCODE = '42501';
    ELSIF NEW.posted_at IS DISTINCT FROM OLD.posted_at THEN
        RAISE EXCEPTION 'Waktu posting stok opname tidak dapat diubah.' USING ERRCODE = '42501';
    END IF;

    IF OLD.status <> 'DRAFT' AND (
        OLD.location_id IS DISTINCT FROM NEW.location_id OR
        OLD.counted_on IS DISTINCT FROM NEW.counted_on OR
        OLD.reason IS DISTINCT FROM NEW.reason
    ) THEN
        RAISE EXCEPTION 'Stok opname berstatus % tidak dapat diubah.', OLD.status USING ERRCODE = '42501';
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_stocktake_lines_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_stocktake_id UUID;
    v_parent_status TEXT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        SELECT status INTO v_parent_status
        FROM public.stocktakes
        WHERE id = OLD.stocktake_id
        FOR SHARE;

        IF v_parent_status IS DISTINCT FROM 'DRAFT' THEN
            RAISE EXCEPTION 'Baris stok opname berstatus % tidak boleh dihapus.', COALESCE(v_parent_status, 'tidak ditemukan')
                USING ERRCODE = '42501';
        END IF;
        RETURN OLD;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.stocktake_id IS DISTINCT FROM NEW.stocktake_id THEN
        RAISE EXCEPTION 'Memindahkan baris stok opname antar-dokumen tidak diizinkan.' USING ERRCODE = '42501';
    END IF;

    v_stocktake_id := NEW.stocktake_id;

    SELECT status INTO v_parent_status
    FROM public.stocktakes
    WHERE id = v_stocktake_id
    FOR SHARE;

    IF v_parent_status IS DISTINCT FROM 'DRAFT' THEN
        RAISE EXCEPTION 'Rincian stok opname tidak boleh diubah karena dokumen berstatus %.', COALESCE(v_parent_status, 'tidak ditemukan')
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "stocktakes_delete" ON public.stocktakes;
CREATE POLICY "stocktakes_delete" ON public.stocktakes
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN' AND status = 'DRAFT');

DROP POLICY IF EXISTS "stocktake_lines_delete" ON public.stocktake_lines;
CREATE POLICY "stocktake_lines_delete" ON public.stocktake_lines
    FOR DELETE TO authenticated
    USING (
        public.get_current_user_role() = 'ADMIN'
        AND EXISTS (
            SELECT 1 FROM public.stocktakes s
            WHERE s.id = stocktake_id AND s.status = 'DRAFT'
        )
    );
