-- ==============================================================================
-- Rahardjo Coffee — Fase 3: Data Stok Gudang (Warehouse Stocks)
-- Migration: 20261127000004_warehouse_stocks.sql
--
-- Mencatat stok gudang bulanan per item Master Data:
--   Stok Awal (opening_stock), Barang Keluar (stock_out), Harga per Unit
--   (unit_price, boleh NULL), Tanggal Kadaluarsa (expiry_date, boleh NULL),
--   dan Nama Pemasok (supplier_name, boleh NULL).
-- Barang Masuk dihitung otomatis di aplikasi dari Realisasi Pembelian pada
-- tabel monthly_purchases (bukan Rencana Pembelian), dengan pengecualian
-- item Buah dan Es Batu yang langsung ke Bar.
-- Stok Akhir = Stok Awal + Barang Masuk - Barang Keluar; Status 'Perlu Restock'
-- bila Stok Akhir <= 2, selain itu 'Aman'; Total Nilai Stok = Stok Akhir x Harga.
-- Akses ketat ADMIN only (Owner & Finance); BARISTA tidak dapat membaca/menulis.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.warehouse_stocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month DATE NOT NULL CHECK (period_month = date_trunc('month', period_month)::date),
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    opening_stock NUMERIC(14,3) NOT NULL DEFAULT 0,
    stock_out NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (stock_out >= 0),
    unit_price NUMERIC(14,2) CHECK (
        unit_price IS NULL OR (unit_price >= 0 AND unit_price = round(unit_price, 2))
    ),
    expiry_date DATE,
    supplier_name TEXT CHECK (supplier_name IS NULL OR char_length(supplier_name) <= 120),
    notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
    created_by UUID NOT NULL REFERENCES auth.users(id),
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_warehouse_stocks_period_item UNIQUE (period_month, item_id)
);

CREATE INDEX IF NOT EXISTS idx_warehouse_stocks_period
    ON public.warehouse_stocks(period_month, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_warehouse_stocks_item_period
    ON public.warehouse_stocks(item_id, period_month);

DROP TRIGGER IF EXISTS trg_warehouse_stocks_touch ON public.warehouse_stocks;
CREATE TRIGGER trg_warehouse_stocks_touch
BEFORE UPDATE ON public.warehouse_stocks
FOR EACH ROW EXECUTE FUNCTION public.finance_touch_updated_at();

-- ------------------------------------------------------------------------------
-- RLS: ADMIN only untuk SELECT, INSERT, UPDATE, DELETE. BARISTA ditolak total.
-- ------------------------------------------------------------------------------
ALTER TABLE public.warehouse_stocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_stocks FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.warehouse_stocks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.warehouse_stocks TO authenticated;

CREATE POLICY "warehouse_stocks_select_admin" ON public.warehouse_stocks
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "warehouse_stocks_insert_admin" ON public.warehouse_stocks
    FOR INSERT TO authenticated
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND created_by = auth.uid());

CREATE POLICY "warehouse_stocks_update_admin" ON public.warehouse_stocks
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN')
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND (updated_by IS NULL OR updated_by = auth.uid())
    );

CREATE POLICY "warehouse_stocks_delete_admin" ON public.warehouse_stocks
    FOR DELETE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');
