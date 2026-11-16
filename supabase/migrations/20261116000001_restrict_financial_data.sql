-- ==============================================================================
-- Rahardjo Coffee — Slice 1: Restrict Financial Data to ADMIN (RLS & Column Security)
-- Migration: 20261116000001_restrict_financial_data.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. RLS Policies: Batasi SELECT goods_receipts & goods_receipt_lines khusus ADMIN
-- Menggantikan kebijakan USING (true) sebelumnya agar vendor prices (unit_price, subtotal)
-- tidak dapat dibaca oleh role BARISTA.
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "receipts_select" ON public.goods_receipts;
CREATE POLICY "receipts_select" ON public.goods_receipts
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

DROP POLICY IF EXISTS "receipt_lines_select" ON public.goods_receipt_lines;
CREATE POLICY "receipt_lines_select" ON public.goods_receipt_lines
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

-- ------------------------------------------------------------------------------
-- 2. Column-Level Privileges: Sembunyikan kolom harga/biaya dari role authenticated
-- (PostgreSQL RLS beroperasi pada level baris; batasan kolom menggunakan GRANT/REVOKE)
-- ------------------------------------------------------------------------------

-- 2A. Tabel public.items: Sembunyikan default_unit_cost
REVOKE SELECT ON public.items FROM authenticated;
GRANT SELECT (
    id,
    code,
    name,
    category_id,
    base_unit_id,
    min_stock_alert,
    monthly_usage_limit,
    is_active,
    created_at,
    updated_at
) ON public.items TO authenticated;

-- Pastikan hak UPDATE & INSERT tetap ada untuk ADMIN (diatur melalui RLS items_update/items_insert)
GRANT INSERT, UPDATE ON public.items TO authenticated;

-- 2B. Tabel public.inventory_movement_lines: Sembunyikan unit_cost_snapshot
REVOKE SELECT ON public.inventory_movement_lines FROM authenticated;
GRANT SELECT (
    id,
    movement_id,
    item_id,
    quantity,
    unit_id,
    base_quantity,
    created_at
) ON public.inventory_movement_lines TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Recreate View: public.v_stock_balances (security_invoker = true)
-- Hapus default_unit_cost dan estimated_stock_value agar view ini aman dibaca oleh BARISTA
-- tanpa membocorkan nilai valuasi keuangan.
-- ------------------------------------------------------------------------------
DROP VIEW IF EXISTS public.v_stock_balances;
CREATE VIEW public.v_stock_balances 
WITH (security_invoker = true)
AS
WITH inbound AS (
    SELECT 
        m.to_location_id AS location_id,
        l.item_id,
        SUM(l.base_quantity) AS total_in
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    WHERE m.to_location_id IS NOT NULL
    GROUP BY m.to_location_id, l.item_id
),
outbound AS (
    SELECT 
        m.from_location_id AS location_id,
        l.item_id,
        SUM(l.base_quantity) AS total_out
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines l ON l.movement_id = m.id
    WHERE m.from_location_id IS NOT NULL
    GROUP BY m.from_location_id, l.item_id
)
SELECT 
    i.id AS item_id,
    i.code AS item_code,
    i.name AS item_name,
    c.name AS category_name,
    u.symbol AS base_unit,
    loc.id AS location_id,
    loc.code AS location_code,
    loc.name AS location_name,
    COALESCE(inb.total_in, 0) - COALESCE(outb.total_out, 0) AS stock_on_hand,
    i.min_stock_alert,
    CASE 
        WHEN (COALESCE(inb.total_in, 0) - COALESCE(outb.total_out, 0)) <= 0 THEN 'habis'
        WHEN (COALESCE(inb.total_in, 0) - COALESCE(outb.total_out, 0)) <= i.min_stock_alert THEN 'restock'
        ELSE 'aman'
    END AS stock_status
FROM public.items i
CROSS JOIN public.storage_locations loc
JOIN public.categories c ON c.id = i.category_id
JOIN public.units u ON u.id = i.base_unit_id
LEFT JOIN inbound inb ON inb.item_id = i.id AND inb.location_id = loc.id
LEFT JOIN outbound outb ON outb.item_id = i.id AND outb.location_id = loc.id
WHERE i.is_active = true AND loc.is_active = true;

GRANT SELECT ON public.v_stock_balances TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Fungsi Khusus ADMIN: public.get_stock_valuation()
-- SECURITY DEFINER untuk menghitung valuasi stok persediaan hanya untuk role ADMIN.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_stock_valuation()
RETURNS TABLE (
    item_id UUID,
    stock_quantity NUMERIC,
    default_unit_cost NUMERIC,
    estimated_stock_value NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak mengakses valuasi persediaan.' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    WITH stock_calc AS (
        SELECT 
            sb.item_id,
            COALESCE(SUM(sb.stock_on_hand), 0) AS total_stock
        FROM public.v_stock_balances sb
        GROUP BY sb.item_id
    )
    SELECT 
        i.id AS item_id,
        COALESCE(sc.total_stock, 0)::NUMERIC AS stock_quantity,
        i.default_unit_cost::NUMERIC AS default_unit_cost,
        (COALESCE(sc.total_stock, 0) * i.default_unit_cost)::NUMERIC AS estimated_stock_value
    FROM public.items i
    LEFT JOIN stock_calc sc ON sc.item_id = i.id
    WHERE i.is_active = true
    ORDER BY i.name ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_stock_valuation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_stock_valuation() TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Fungsi Khusus ADMIN: public.get_item_costs()
-- SECURITY DEFINER untuk kebutuhan tampilan master data ADMIN yang memerlukan info biaya barang.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_item_costs()
RETURNS TABLE (
    item_id UUID,
    default_unit_cost NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak mengakses harga pokok barang.' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT 
        i.id AS item_id,
        i.default_unit_cost::NUMERIC AS default_unit_cost
    FROM public.items i
    ORDER BY i.id ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_item_costs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_item_costs() TO authenticated;
