-- ==============================================================================
-- Rahardjo Coffee — Izin Hapus Kategori (ADMIN only, dilindungi FK RESTRICT)
-- Migration: 20261129000002_category_delete_policies.sql
--
-- Mengizinkan ADMIN menghapus kategori bahan baku (`categories`) dan kategori
-- pengeluaran (`expense_categories`) yang belum/tidak lagi direferensikan.
-- Foreign key ON DELETE RESTRICT pada `items`, `expenses`, dan `budget_lines`
-- otomatis mencegah penghapusan kategori yang masih dipakai data transaksi.
-- ==============================================================================

DROP POLICY IF EXISTS "categories_delete" ON public.categories;
CREATE POLICY "categories_delete" ON public.categories
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "expense_categories_delete_admin" ON public.expense_categories;
CREATE POLICY "expense_categories_delete_admin" ON public.expense_categories
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
