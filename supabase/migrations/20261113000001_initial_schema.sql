-- ==============================================================================
-- Rahardjo Coffee — Initial Database Schema & Security Foundation (P0 Revision 2)
-- Migration: 20261113000001_initial_schema.sql
-- Status: REVISI 2 BERDASARKAN INDEPENDENT REVIEW
-- ==============================================================================

-- 1. Ekstensi Standar Kriptografi & UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 2. Identity & Access Management (Profiles & RBAC)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'BARISTA' CHECK (role IN ('ADMIN', 'BARISTA')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Security Helper Function untuk membaca role tanpa rekursi RLS
CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

REVOKE EXECUTE ON FUNCTION public.get_current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;

-- Automatic Profile Provisioning Trigger (Temuan 1: Selalu BARISTA, tidak mengambil dari metadata)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
        'BARISTA' -- Hardcoded default untuk semua pendaftaran biasa
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Bootstrap ADMIN Aman (Temuan 1: Hanya bisa dijalankan jika belum ada ADMIN sama sekali)
CREATE OR REPLACE FUNCTION public.bootstrap_initial_admin(p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
BEGIN
    -- Concurrency Protection: Kunci eksklusif transaksi berbasis advisory lock (Mencegah dua panggilan concurrent menjadi admin)
    PERFORM pg_advisory_xact_lock(hashtext('rahardjo_bootstrap_admin_lock'));

    -- Tolak jika sudah ada ADMIN aktif di dalam sistem
    IF EXISTS (SELECT 1 FROM public.profiles WHERE role = 'ADMIN' AND is_active = true) THEN
        RAISE EXCEPTION 'Bootstrap ditolak: Akun ADMIN sudah terkonfigurasi di dalam sistem.' USING ERRCODE = '42501';
    END IF;

    SELECT id INTO v_user_id FROM auth.users WHERE email = p_email;
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Pengguna dengan email "%" belum terdaftar di auth.users.', p_email USING ERRCODE = 'P0002';
    END IF;

    PERFORM set_config('app.invoking_rpc', 'bootstrap_initial_admin', true);

    INSERT INTO public.profiles (id, full_name, role, is_active, updated_at)
    VALUES (
        v_user_id, 
        COALESCE((SELECT raw_user_meta_data->>'full_name' FROM auth.users WHERE id = v_user_id), 'System Administrator'), 
        'ADMIN', 
        true,
        now()
    )
    ON CONFLICT (id) DO UPDATE 
    SET role = 'ADMIN', is_active = true, updated_at = now();

    RETURN jsonb_build_object('success', true, 'user_id', v_user_id, 'email', p_email, 'role', 'ADMIN');
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.bootstrap_initial_admin(TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_initial_admin(TEXT) TO service_role;

-- Trigger: Cegah perubahan role dan is_active oleh user non-ADMIN (Temuan 6)
CREATE OR REPLACE FUNCTION public.check_profile_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Tolak jika direct client query mencoba mengubah role atau is_active
    IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active OR NEW.id IS DISTINCT FROM OLD.id) THEN
        -- Kasus 0: Sesi langsung oleh Database Superuser (postgres / migrasi / seeding)
        IF SESSION_USER = 'postgres' THEN
            NEW.updated_at := now();
            RETURN NEW;
        END IF;

        -- Kasus 1: Dipanggil oleh RPC bootstrap_initial_admin yang berjalan sebagai postgres/supabase_admin
        IF CURRENT_USER IN ('postgres', 'supabase_admin') AND current_setting('app.invoking_rpc', true) = 'bootstrap_initial_admin' THEN
            NEW.updated_at := now();
            RETURN NEW;
        END IF;

        -- Kasus 2: Caller adalah user aktif dengan role ADMIN
        IF public.get_current_user_role() = 'ADMIN' THEN
            NEW.updated_at := now();
            RETURN NEW;
        END IF;

        -- Kasus 3: Selain di atas, tolak keras!
        IF NEW.role IS DISTINCT FROM OLD.role THEN
            RAISE EXCEPTION 'Akses ditolak: Anda tidak memiliki izin untuk mengubah peran (role).' USING ERRCODE = '42501';
        END IF;
        IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
            RAISE EXCEPTION 'Akses ditolak: Anda tidak memiliki izin untuk mengubah status aktif akun.' USING ERRCODE = '42501';
        END IF;
        IF NEW.id IS DISTINCT FROM OLD.id THEN
            RAISE EXCEPTION 'Akses ditolak: ID profil pengguna tidak dapat diubah.' USING ERRCODE = '42501';
        END IF;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_check_update ON public.profiles;
CREATE TRIGGER trg_profile_check_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.check_profile_update();

-- RLS: Profiles (Per-operation Policies)
CREATE POLICY "profiles_select_policy"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id OR public.get_current_user_role() = 'ADMIN');

CREATE POLICY "profiles_update_self_name"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (
    auth.uid() = id AND 
    role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()) AND
    is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
);

CREATE POLICY "profiles_admin_update"
ON public.profiles FOR UPDATE
TO authenticated
USING (public.get_current_user_role() = 'ADMIN')
WITH CHECK (public.get_current_user_role() = 'ADMIN');

CREATE POLICY "profiles_delete_deny"
ON public.profiles FOR DELETE
TO authenticated
USING (false);

-- ==============================================================================
-- 3. Master Data Foundation
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    symbol TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vendors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    contact_person TEXT,
    phone TEXT,
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Model 2 Lokasi Fisik: Gudang Utama (WH_MAIN) vs Area Bar Operasional (BAR_OPS)
CREATE TABLE IF NOT EXISTS public.storage_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE CHECK (code IN ('WH_MAIN', 'BAR_OPS')),
    name TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
    base_unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
    min_stock_alert NUMERIC NOT NULL DEFAULT 0 CHECK (min_stock_alert >= 0),
    default_unit_cost NUMERIC NOT NULL DEFAULT 0 CHECK (default_unit_cost >= 0),
    monthly_usage_limit NUMERIC DEFAULT NULL CHECK (monthly_usage_limit IS NULL OR monthly_usage_limit >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Unique composite untuk foreign key constraint konversi satuan dasar
    CONSTRAINT uq_item_base_unit UNIQUE (id, base_unit_id)
);

-- Konversi Satuan Spesifik per Item (Purchase Unit -> Base Unit)
CREATE TABLE IF NOT EXISTS public.item_unit_conversions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID NOT NULL,
    from_unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
    to_unit_id UUID NOT NULL,
    multiplier NUMERIC NOT NULL CHECK (multiplier > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    
    CONSTRAINT uq_item_unit_conversion UNIQUE (item_id, from_unit_id),
    -- Engine-Enforced: to_unit_id WAJIB sama persis dengan base_unit_id item
    CONSTRAINT fk_conversion_to_base_unit FOREIGN KEY (item_id, to_unit_id) 
        REFERENCES public.items(id, base_unit_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_items_category ON public.items(category_id);
CREATE INDEX IF NOT EXISTS idx_items_code ON public.items(code);
CREATE INDEX IF NOT EXISTS idx_conversions_item ON public.item_unit_conversions(item_id);

-- RLS Master Data: SELECT authenticated, INSERT/UPDATE ADMIN, DELETE DENIED
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_unit_conversions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "categories_select" ON public.categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "categories_insert" ON public.categories FOR INSERT TO authenticated WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "categories_update" ON public.categories FOR UPDATE TO authenticated USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "categories_delete" ON public.categories FOR DELETE TO authenticated USING (false);

CREATE POLICY "units_select" ON public.units FOR SELECT TO authenticated USING (true);
CREATE POLICY "units_insert" ON public.units FOR INSERT TO authenticated WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "units_update" ON public.units FOR UPDATE TO authenticated USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "units_delete" ON public.units FOR DELETE TO authenticated USING (false);

CREATE POLICY "vendors_select" ON public.vendors FOR SELECT TO authenticated USING (true);
CREATE POLICY "vendors_insert" ON public.vendors FOR INSERT TO authenticated WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "vendors_update" ON public.vendors FOR UPDATE TO authenticated USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "vendors_delete" ON public.vendors FOR DELETE TO authenticated USING (false);

CREATE POLICY "locations_select" ON public.storage_locations FOR SELECT TO authenticated USING (true);
CREATE POLICY "locations_insert" ON public.storage_locations FOR INSERT TO authenticated WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "locations_update" ON public.storage_locations FOR UPDATE TO authenticated USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "locations_delete" ON public.storage_locations FOR DELETE TO authenticated USING (false);

CREATE POLICY "items_select" ON public.items FOR SELECT TO authenticated USING (true);
CREATE POLICY "items_insert" ON public.items FOR INSERT TO authenticated WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "items_update" ON public.items FOR UPDATE TO authenticated USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "items_delete" ON public.items FOR DELETE TO authenticated USING (false);

CREATE POLICY "conversions_select" ON public.item_unit_conversions FOR SELECT TO authenticated USING (true);
CREATE POLICY "conversions_insert" ON public.item_unit_conversions FOR INSERT TO authenticated WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "conversions_update" ON public.item_unit_conversions FOR UPDATE TO authenticated USING (public.get_current_user_role() = 'ADMIN') WITH CHECK (public.get_current_user_role() = 'ADMIN');
CREATE POLICY "conversions_delete" ON public.item_unit_conversions FOR DELETE TO authenticated USING (false);

-- ==============================================================================
-- 4. Goods Receiving (Penerimaan Barang Supplier ke Gudang Utama)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.goods_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number TEXT NOT NULL UNIQUE,
    vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
    destination_location_id UUID NOT NULL REFERENCES public.storage_locations(id) ON DELETE RESTRICT,
    invoice_number TEXT,
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    received_by UUID NOT NULL REFERENCES auth.users(id),
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED', 'VOID')),
    total_cost NUMERIC NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.goods_receipt_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID NOT NULL REFERENCES public.goods_receipts(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    received_quantity NUMERIC NOT NULL CHECK (received_quantity > 0),
    received_unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
    conversion_factor NUMERIC NOT NULL DEFAULT 1 CHECK (conversion_factor > 0),
    base_quantity NUMERIC GENERATED ALWAYS AS (received_quantity * conversion_factor) STORED,
    unit_price NUMERIC NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    subtotal NUMERIC GENERATED ALWAYS AS (received_quantity * unit_price) STORED,
    unit_cost_base NUMERIC GENERATED ALWAYS AS (
        CASE 
            WHEN (received_quantity * conversion_factor) > 0 
            THEN (received_quantity * unit_price) / (received_quantity * conversion_factor)
            ELSE 0 
        END
    ) STORED,
    expiry_date DATE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_goods_receipts_vendor ON public.goods_receipts(vendor_id);
CREATE INDEX IF NOT EXISTS idx_goods_receipts_date ON public.goods_receipts(received_date);
CREATE INDEX IF NOT EXISTS idx_receipt_lines_receipt ON public.goods_receipt_lines(receipt_id);
CREATE INDEX IF NOT EXISTS idx_receipt_lines_item ON public.goods_receipt_lines(item_id);

-- Trigger: Validasi conversion_factor sesuai master data konversi item (Temuan 7)
CREATE OR REPLACE FUNCTION public.validate_receipt_line_conversion()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_base_unit_id UUID;
    v_expected_multiplier NUMERIC;
BEGIN
    SELECT base_unit_id INTO v_base_unit_id FROM public.items WHERE id = NEW.item_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item dengan ID % tidak ditemukan.', NEW.item_id;
    END IF;

    IF NEW.received_unit_id = v_base_unit_id THEN
        IF NEW.conversion_factor != 1 THEN
            RAISE EXCEPTION 'Untuk satuan dasar item, conversion_factor harus bernilai 1.';
        END IF;
    ELSE
        SELECT multiplier INTO v_expected_multiplier 
        FROM public.item_unit_conversions 
        WHERE item_id = NEW.item_id AND from_unit_id = NEW.received_unit_id;

        IF v_expected_multiplier IS NULL THEN
            RAISE EXCEPTION 'Konversi satuan dari unit % ke base unit item tidak ditemukan di master data.', NEW.received_unit_id;
        END IF;

        IF NEW.conversion_factor != v_expected_multiplier THEN
            RAISE EXCEPTION 'conversion_factor (%) tidak sesuai dengan konfigurasi master konversi (%).', NEW.conversion_factor, v_expected_multiplier;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_receipt_line_conversion ON public.goods_receipt_lines;
CREATE TRIGGER trg_validate_receipt_line_conversion
BEFORE INSERT OR UPDATE ON public.goods_receipt_lines
FOR EACH ROW EXECUTE FUNCTION public.validate_receipt_line_conversion();

-- Trigger: Cegah perubahan langsung status receipt dan cegah edit dokumen non-DRAFT (Temuan 3)
CREATE OR REPLACE FUNCTION public.check_receipt_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status != 'DRAFT' THEN
            RAISE EXCEPTION 'Penerimaan barang dengan status % tidak boleh dihapus.', OLD.status;
        END IF;
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'DRAFT' AND NEW.status = 'POSTED' THEN
            IF CURRENT_USER NOT IN ('postgres', 'supabase_admin') OR current_setting('app.invoking_rpc', true) IS DISTINCT FROM 'post_goods_receipt' THEN
                RAISE EXCEPTION 'Status penerimaan barang hanya dapat diubah ke POSTED melalui fungsi post_goods_receipt().' USING ERRCODE = '42501';
            END IF;
        ELSIF OLD.status = 'POSTED' AND NEW.status = 'VOID' THEN
            IF CURRENT_USER NOT IN ('postgres', 'supabase_admin') OR current_setting('app.invoking_rpc', true) IS DISTINCT FROM 'reverse_goods_receipt' THEN
                RAISE EXCEPTION 'Status penerimaan barang hanya dapat diubah ke VOID melalui fungsi reverse_goods_receipt().' USING ERRCODE = '42501';
            END IF;
        ELSIF OLD.status != NEW.status THEN
            RAISE EXCEPTION 'Perubahan status penerimaan barang dari % ke % tidak diizinkan.', OLD.status, NEW.status USING ERRCODE = '42501';
        END IF;

        IF OLD.status != 'DRAFT' AND (
            OLD.receipt_number != NEW.receipt_number OR 
            OLD.vendor_id != NEW.vendor_id OR 
            OLD.destination_location_id != NEW.destination_location_id OR
            OLD.received_date != NEW.received_date
        ) THEN
            RAISE EXCEPTION 'Penerimaan barang berstatus % tidak dapat diubah.', OLD.status;
        END IF;

        NEW.updated_at := now();
        RETURN NEW;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_goods_receipts_immutable ON public.goods_receipts;
CREATE TRIGGER trg_goods_receipts_immutable
BEFORE UPDATE OR DELETE ON public.goods_receipts
FOR EACH ROW EXECUTE FUNCTION public.check_receipt_immutable();

-- Trigger: Cegah reparenting detail dan modifikasi detail pada receipt non-DRAFT (Temuan 10)
CREATE OR REPLACE FUNCTION public.check_receipt_lines_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_parent_status TEXT;
    v_target_receipt_id UUID;
BEGIN
    -- Cegah pemindahan baris detail antar-receipt
    IF TG_OP = 'UPDATE' THEN
        IF OLD.receipt_id != NEW.receipt_id THEN
            RAISE EXCEPTION 'Memindahkan baris detail antar-dokumen penerimaan (receipt_id) tidak diizinkan.';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        v_target_receipt_id := OLD.receipt_id;
    ELSE
        v_target_receipt_id := NEW.receipt_id;
    END IF;

    SELECT status INTO v_parent_status FROM public.goods_receipts WHERE id = v_target_receipt_id;
    IF v_parent_status != 'DRAFT' THEN
        RAISE EXCEPTION 'Rincian penerimaan barang tidak boleh diubah atau dihapus karena dokumen berstatus %.', v_parent_status;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_receipt_lines_immutable ON public.goods_receipt_lines;
CREATE TRIGGER trg_receipt_lines_immutable
BEFORE INSERT OR UPDATE OR DELETE ON public.goods_receipt_lines
FOR EACH ROW EXECUTE FUNCTION public.check_receipt_lines_immutable();

-- RLS Goods Receipts (Temuan 3: WITH CHECK status = 'DRAFT' menutup update status via client)
ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipt_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "receipts_select" ON public.goods_receipts FOR SELECT TO authenticated USING (true);
CREATE POLICY "receipts_insert" ON public.goods_receipts FOR INSERT TO authenticated 
WITH CHECK (
    public.get_current_user_role() = 'ADMIN' AND 
    status = 'DRAFT' AND 
    (received_by = auth.uid() OR public.get_current_user_role() = 'ADMIN')
);
CREATE POLICY "receipts_update" ON public.goods_receipts FOR UPDATE TO authenticated 
USING (public.get_current_user_role() = 'ADMIN' AND status = 'DRAFT')
WITH CHECK (public.get_current_user_role() = 'ADMIN' AND status = 'DRAFT');

CREATE POLICY "receipts_delete" ON public.goods_receipts FOR DELETE TO authenticated 
USING (public.get_current_user_role() = 'ADMIN' AND status = 'DRAFT');

CREATE POLICY "receipt_lines_select" ON public.goods_receipt_lines FOR SELECT TO authenticated USING (true);
CREATE POLICY "receipt_lines_insert" ON public.goods_receipt_lines FOR INSERT TO authenticated 
WITH CHECK (
    public.get_current_user_role() = 'ADMIN' AND 
    EXISTS (SELECT 1 FROM public.goods_receipts r WHERE r.id = receipt_id AND r.status = 'DRAFT')
);
CREATE POLICY "receipt_lines_update" ON public.goods_receipt_lines FOR UPDATE TO authenticated 
USING (
    public.get_current_user_role() = 'ADMIN' AND 
    EXISTS (SELECT 1 FROM public.goods_receipts r WHERE r.id = receipt_id AND r.status = 'DRAFT')
)
WITH CHECK (
    public.get_current_user_role() = 'ADMIN' AND 
    EXISTS (SELECT 1 FROM public.goods_receipts r WHERE r.id = receipt_id AND r.status = 'DRAFT')
);
CREATE POLICY "receipt_lines_delete" ON public.goods_receipt_lines FOR DELETE TO authenticated 
USING (
    public.get_current_user_role() = 'ADMIN' AND 
    EXISTS (SELECT 1 FROM public.goods_receipts r WHERE r.id = receipt_id AND r.status = 'DRAFT')
);

-- ==============================================================================
-- 5. Inventory Movement Ledger (Single Source of Truth)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_number TEXT NOT NULL UNIQUE,
    movement_type TEXT NOT NULL CHECK (movement_type IN (
        'OPENING_BALANCE',
        'GOODS_RECEIVING',
        'GOODS_RECEIPT_REVERSAL',
        'INTERNAL_TRANSFER',
        'SOLD_CONSUMPTION',
        'CALIBRATION',
        'WASTE',
        'EXPIRED',
        'STOCKTAKE_ADJUSTMENT'
    )),
    from_location_id UUID REFERENCES public.storage_locations(id) ON DELETE RESTRICT,
    to_location_id UUID REFERENCES public.storage_locations(id) ON DELETE RESTRICT,
    reference_type TEXT CHECK (reference_type IN ('GOODS_RECEIPT', 'SHIFT_REPORT', 'INTERNAL_TRANSFER', 'STOCKTAKE', 'MANUAL_ADJUSTMENT')),
    reference_id UUID,
    created_by UUID NOT NULL REFERENCES auth.users(id),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Invariant: Transfer antar-lokasi harus memiliki asal dan tujuan yang valid serta berbeda
    CONSTRAINT check_transfer_locations CHECK (
        movement_type != 'INTERNAL_TRANSFER' OR 
        (from_location_id IS NOT NULL AND to_location_id IS NOT NULL AND from_location_id != to_location_id)
    ),
    -- Invariant: Barang masuk wajib memiliki to_location_id
    CONSTRAINT check_inbound_location CHECK (
        movement_type NOT IN ('OPENING_BALANCE', 'GOODS_RECEIVING') OR (to_location_id IS NOT NULL)
    ),
    -- Invariant: Pengurangan / konsumsi wajib memiliki from_location_id
    CONSTRAINT check_outbound_location CHECK (
        movement_type NOT IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED', 'GOODS_RECEIPT_REVERSAL') OR (from_location_id IS NOT NULL)
    )
);

CREATE TABLE IF NOT EXISTS public.inventory_movement_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_id UUID NOT NULL REFERENCES public.inventory_movements(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    quantity NUMERIC NOT NULL CHECK (quantity > 0),
    unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
    base_quantity NUMERIC NOT NULL CHECK (base_quantity > 0),
    unit_cost_snapshot NUMERIC NOT NULL DEFAULT 0 CHECK (unit_cost_snapshot >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_movements_from_loc ON public.inventory_movements(from_location_id);
CREATE INDEX IF NOT EXISTS idx_movements_to_loc ON public.inventory_movements(to_location_id);
CREATE INDEX IF NOT EXISTS idx_movements_type ON public.inventory_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_movements_ref ON public.inventory_movements(reference_type, reference_id);
CREATE INDEX IF NOT EXISTS idx_movement_lines_item ON public.inventory_movement_lines(item_id);
CREATE INDEX IF NOT EXISTS idx_movement_lines_mov ON public.inventory_movement_lines(movement_id);

-- Cegah duplicate movement untuk shift report dan goods receipt yang sama
CREATE UNIQUE INDEX IF NOT EXISTS uq_shift_movements ON public.inventory_movements(reference_id, movement_type) 
WHERE reference_type = 'SHIFT_REPORT';

CREATE UNIQUE INDEX IF NOT EXISTS uq_receipt_movements ON public.inventory_movements(reference_id, movement_type) 
WHERE reference_type = 'GOODS_RECEIPT';

-- RLS Ledger: DIRECT CLIENT INSERT DIBLOKIR TOTAL!
-- Seluruh mutasi persediaan WAJIB melalui Stored Procedure / RPC tervalidasi.
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movement_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "movements_select" ON public.inventory_movements FOR SELECT TO authenticated USING (true);
CREATE POLICY "movements_insert_deny" ON public.inventory_movements FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY "movements_update_deny" ON public.inventory_movements FOR UPDATE TO authenticated USING (false);
CREATE POLICY "movements_delete_deny" ON public.inventory_movements FOR DELETE TO authenticated USING (false);

CREATE POLICY "movement_lines_select" ON public.inventory_movement_lines FOR SELECT TO authenticated USING (true);
CREATE POLICY "movement_lines_insert_deny" ON public.inventory_movement_lines FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY "movement_lines_update_deny" ON public.inventory_movement_lines FOR UPDATE TO authenticated USING (false);
CREATE POLICY "movement_lines_delete_deny" ON public.inventory_movement_lines FOR DELETE TO authenticated USING (false);

-- ==============================================================================
-- 6. Dynamic Projection View: Saldo Stok Real-Time (Security Invoker)
-- ==============================================================================
CREATE OR REPLACE VIEW public.v_stock_balances 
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
    i.default_unit_cost,
    (COALESCE(inb.total_in, 0) - COALESCE(outb.total_out, 0)) * i.default_unit_cost AS estimated_stock_value,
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

-- ==============================================================================
-- 7. Shift & Daily Report Operations
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE CHECK (code IN ('SHIFT_1', 'SHIFT_2')),
    name TEXT NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL
);

-- RLS Shifts diaktifkan secara eksplisit (Temuan 2)
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shifts_select" ON public.shifts FOR SELECT TO authenticated USING (true);
CREATE POLICY "shifts_insert_deny" ON public.shifts FOR INSERT TO authenticated WITH CHECK (false);
CREATE POLICY "shifts_update_deny" ON public.shifts FOR UPDATE TO authenticated USING (false);
CREATE POLICY "shifts_delete_deny" ON public.shifts FOR DELETE TO authenticated USING (false);

CREATE TABLE IF NOT EXISTS public.shift_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_date DATE NOT NULL,
    shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE RESTRICT,
    incharge_id UUID NOT NULL REFERENCES auth.users(id),
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'LOCKED')),
    submitted_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_shift_per_day UNIQUE (report_date, shift_id)
);

CREATE TABLE IF NOT EXISTS public.shift_report_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_report_id UUID NOT NULL REFERENCES public.shift_reports(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    opening_qty NUMERIC NOT NULL DEFAULT 0 CHECK (opening_qty >= 0),
    incoming_1_qty NUMERIC NOT NULL DEFAULT 0 CHECK (incoming_1_qty >= 0),
    incoming_2_qty NUMERIC NOT NULL DEFAULT 0 CHECK (incoming_2_qty >= 0),
    sold_qty NUMERIC NOT NULL DEFAULT 0 CHECK (sold_qty >= 0),
    calibration_qty NUMERIC NOT NULL DEFAULT 0 CHECK (calibration_qty >= 0),
    waste_qty NUMERIC NOT NULL DEFAULT 0 CHECK (waste_qty >= 0),
    closing_qty NUMERIC NOT NULL CHECK (closing_qty >= 0),
    
    closing_calculated NUMERIC GENERATED ALWAYS AS (
        opening_qty + incoming_1_qty + incoming_2_qty - sold_qty - calibration_qty - waste_qty
    ) STORED,

    CONSTRAINT uq_shift_line_item UNIQUE (shift_report_id, item_id),
    -- Hard Block: Closing wajib sama persis dengan hasil perhitungan matematis
    CONSTRAINT check_closing_exact CHECK (
        closing_qty = (opening_qty + incoming_1_qty + incoming_2_qty - sold_qty - calibration_qty - waste_qty)
    )
);

CREATE INDEX IF NOT EXISTS idx_shift_reports_date ON public.shift_reports(report_date);
CREATE INDEX IF NOT EXISTS idx_shift_lines_report ON public.shift_report_lines(shift_report_id);
CREATE INDEX IF NOT EXISTS idx_shift_lines_item ON public.shift_report_lines(item_id);

-- Trigger: Cegah perubahan langsung status shift dan proteksi shift non-DRAFT (Temuan 4)
CREATE OR REPLACE FUNCTION public.check_shift_report_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status != 'DRAFT' THEN
            RAISE EXCEPTION 'Laporan shift dengan status % tidak boleh dihapus.', OLD.status;
        END IF;
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status = 'DRAFT' AND NEW.status = 'SUBMITTED' THEN
            IF CURRENT_USER NOT IN ('postgres', 'supabase_admin') OR current_setting('app.invoking_rpc', true) IS DISTINCT FROM 'submit_shift_report' THEN
                RAISE EXCEPTION 'Status laporan shift hanya dapat diubah ke SUBMITTED melalui fungsi submit_shift_report().' USING ERRCODE = '42501';
            END IF;
        ELSIF OLD.status = 'SUBMITTED' AND NEW.status != 'LOCKED' THEN
            RAISE EXCEPTION 'Laporan shift yang sudah SUBMITTED tidak dapat diubah kembali ke status %.', NEW.status USING ERRCODE = '42501';
        ELSIF OLD.status = 'LOCKED' THEN
            RAISE EXCEPTION 'Laporan shift yang sudah LOCKED tidak dapat diubah.' USING ERRCODE = '42501';
        END IF;

        NEW.updated_at := now();
        RETURN NEW;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_shift_reports_immutable ON public.shift_reports;
CREATE TRIGGER trg_shift_reports_immutable
BEFORE UPDATE OR DELETE ON public.shift_reports
FOR EACH ROW EXECUTE FUNCTION public.check_shift_report_immutable();

-- Trigger: Cegah reparenting detail shift dan modifikasi pada shift non-DRAFT (Temuan 9 & 10)
CREATE OR REPLACE FUNCTION public.check_shift_lines_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_parent_status TEXT;
    v_target_report_id UUID;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD.shift_report_id != NEW.shift_report_id THEN
            RAISE EXCEPTION 'Memindahkan baris detail antar-laporan shift (shift_report_id) tidak diizinkan.';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        v_target_report_id := OLD.shift_report_id;
    ELSE
        v_target_report_id := NEW.shift_report_id;
    END IF;

    SELECT status INTO v_parent_status FROM public.shift_reports WHERE id = v_target_report_id;
    IF v_parent_status != 'DRAFT' THEN
        RAISE EXCEPTION 'Rincian laporan shift tidak boleh diubah atau dihapus karena dokumen berstatus %.', v_parent_status;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_shift_lines_immutable ON public.shift_report_lines;
CREATE TRIGGER trg_shift_lines_immutable
BEFORE INSERT OR UPDATE OR DELETE ON public.shift_report_lines
FOR EACH ROW EXECUTE FUNCTION public.check_shift_lines_immutable();

ALTER TABLE public.shift_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shift_report_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "shift_reports_select" ON public.shift_reports FOR SELECT TO authenticated USING (true);
CREATE POLICY "shift_reports_insert" ON public.shift_reports FOR INSERT TO authenticated 
WITH CHECK (
    status = 'DRAFT' AND 
    (auth.uid() = incharge_id OR public.get_current_user_role() = 'ADMIN')
);
-- Temuan 4: WITH CHECK status = 'DRAFT' menutup jalan pintas client mengupdate status ke SUBMITTED
CREATE POLICY "shift_reports_update" ON public.shift_reports FOR UPDATE TO authenticated 
USING (
    (status = 'DRAFT' AND (auth.uid() = incharge_id OR public.get_current_user_role() = 'ADMIN')) OR
    public.get_current_user_role() = 'ADMIN'
)
WITH CHECK (
    (status = 'DRAFT' AND (auth.uid() = incharge_id OR public.get_current_user_role() = 'ADMIN')) OR
    (status = 'LOCKED' AND public.get_current_user_role() = 'ADMIN')
);

CREATE POLICY "shift_reports_delete" ON public.shift_reports FOR DELETE TO authenticated 
USING (status = 'DRAFT' AND (auth.uid() = incharge_id OR public.get_current_user_role() = 'ADMIN'));

CREATE POLICY "shift_lines_select" ON public.shift_report_lines FOR SELECT TO authenticated USING (true);
CREATE POLICY "shift_lines_insert" ON public.shift_report_lines FOR INSERT TO authenticated 
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.shift_reports r 
        WHERE r.id = shift_report_id AND r.status = 'DRAFT' AND 
        (r.incharge_id = auth.uid() OR public.get_current_user_role() = 'ADMIN')
    )
);
CREATE POLICY "shift_lines_update" ON public.shift_report_lines FOR UPDATE TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM public.shift_reports r 
        WHERE r.id = shift_report_id AND r.status = 'DRAFT' AND 
        (r.incharge_id = auth.uid() OR public.get_current_user_role() = 'ADMIN')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.shift_reports r 
        WHERE r.id = shift_report_id AND r.status = 'DRAFT' AND 
        (r.incharge_id = auth.uid() OR public.get_current_user_role() = 'ADMIN')
    )
);
CREATE POLICY "shift_lines_delete" ON public.shift_report_lines FOR DELETE TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM public.shift_reports r 
        WHERE r.id = shift_report_id AND r.status = 'DRAFT' AND 
        (r.incharge_id = auth.uid() OR public.get_current_user_role() = 'ADMIN')
    )
);

-- ==============================================================================
-- 7C. Alokasi Transfer Antar-Shift (Revisi 3: Proteksi Double Claim & Concurrency)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.shift_transfer_allocations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_report_id UUID NOT NULL REFERENCES public.shift_reports(id) ON DELETE CASCADE,
    movement_id UUID NOT NULL REFERENCES public.inventory_movements(id) ON DELETE RESTRICT,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    allocated_quantity NUMERIC(12,2) NOT NULL CHECK (allocated_quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_shift_transfer_item UNIQUE (shift_report_id, movement_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_shift_alloc_movement ON public.shift_transfer_allocations(movement_id, item_id);
CREATE INDEX IF NOT EXISTS idx_shift_alloc_report ON public.shift_transfer_allocations(shift_report_id);

ALTER TABLE public.shift_transfer_allocations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "shift_allocations_select" ON public.shift_transfer_allocations
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY "shift_allocations_deny_insert" ON public.shift_transfer_allocations
    FOR INSERT TO authenticated
    WITH CHECK (false);

CREATE POLICY "shift_allocations_deny_update" ON public.shift_transfer_allocations
    FOR UPDATE TO authenticated
    USING (false);

CREATE POLICY "shift_allocations_deny_delete" ON public.shift_transfer_allocations
    FOR DELETE TO authenticated
    USING (false);

-- ==============================================================================
-- 8. Validated RPC Functions (SECURITY DEFINER dengan Authorizations Lengkap)
-- ==============================================================================

-- A. Posting Penerimaan Barang Supplier (Goods Receiving -> Gudang Utama)
CREATE OR REPLACE FUNCTION public.post_goods_receipt(p_receipt_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_receipt RECORD;
    v_mov_id UUID;
    v_mov_number TEXT;
    v_dest_code TEXT;
    v_total_calculated NUMERIC := 0;
    v_line RECORD;
    v_receiver_active BOOLEAN;
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
BEGIN
    -- 1. Validasi Autentikasi & Caller Profile
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun pengguna dinonaktifkan.' USING ERRCODE = '42501';
    END IF;

    IF v_caller_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak memposting penerimaan barang.' USING ERRCODE = '42501';
    END IF;

    -- 2. Lock Header dan Verifikasi Dokumen Ada & Berstatus DRAFT
    SELECT * INTO v_receipt FROM public.goods_receipts WHERE id = p_receipt_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Penerimaan barang tidak ditemukan.';
    END IF;

    IF v_receipt.status != 'DRAFT' THEN
        RAISE EXCEPTION 'Penerimaan barang sudah berstatus % dan tidak dapat diposting ulang.', v_receipt.status;
    END IF;

    -- Validasi penerima adalah pengguna yang aktif (Temuan 10)
    SELECT is_active INTO v_receiver_active FROM public.profiles WHERE id = v_receipt.received_by;
    IF v_receiver_active IS NOT TRUE THEN
        RAISE EXCEPTION 'Pengguna penerima barang (received_by) tidak valid atau tidak aktif.';
    END IF;

    -- 3. Validasi Lokasi Tujuan adalah Gudang Aktif
    SELECT code INTO v_dest_code FROM public.storage_locations WHERE id = v_receipt.destination_location_id AND is_active = true;
    IF v_dest_code IS NULL OR v_dest_code != 'WH_MAIN' THEN
        RAISE EXCEPTION 'Lokasi tujuan penerimaan barang harus Gudang Utama (WH_MAIN).';
    END IF;

    -- 4. Validasi Dokumen Memiliki Minimal 1 Detail Baris
    IF NOT EXISTS (SELECT 1 FROM public.goods_receipt_lines WHERE receipt_id = p_receipt_id) THEN
        RAISE EXCEPTION 'Penerimaan barang harus memiliki minimal satu rincian item barang.';
    END IF;

    -- 5. Hitung & Validasi Konsistensi Total Biaya
    SELECT COALESCE(SUM(subtotal), 0) INTO v_total_calculated FROM public.goods_receipt_lines WHERE receipt_id = p_receipt_id;

    -- Set session variable agar trigger check_receipt_immutable mengizinkan DRAFT -> POSTED (Temuan 3)
    PERFORM set_config('app.invoking_rpc', 'post_goods_receipt', true);

    -- 6. Update Status Menjadi POSTED dan Sinkronkan Total Biaya
    UPDATE public.goods_receipts 
    SET status = 'POSTED', total_cost = v_total_calculated, updated_at = now() 
    WHERE id = p_receipt_id;

    -- 7. Buat Movement Header (Inbound ke Gudang)
    v_mov_number := 'MOV-RCV-' || to_char(v_receipt.received_date, 'YYYYMMDD') || '-' || substring(p_receipt_id::text, 1, 8);

    INSERT INTO public.inventory_movements (
        movement_number,
        movement_type,
        from_location_id,
        to_location_id,
        reference_type,
        reference_id,
        created_by,
        occurred_at,
        notes
    ) VALUES (
        v_mov_number,
        'GOODS_RECEIVING',
        NULL,
        v_receipt.destination_location_id,
        'GOODS_RECEIPT',
        p_receipt_id,
        auth.uid(),
        now(),
        'Posting penerimaan barang dari vendor'
    ) RETURNING id INTO v_mov_id;

    -- 8. Masukkan Lines Mutasi dengan Konsistensi Snapshot
    FOR v_line IN SELECT * FROM public.goods_receipt_lines WHERE receipt_id = p_receipt_id ORDER BY id LOOP
        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        ) VALUES (
            v_mov_id, v_line.item_id, v_line.received_quantity, v_line.received_unit_id,
            v_line.base_quantity, v_line.unit_cost_base
        );
    END LOOP;

    RETURN jsonb_build_object('success', true, 'movement_number', v_mov_number, 'total_cost', v_total_calculated);
END;
$$;

-- B. Reversal Penerimaan Barang (Temuan 5: Agregasi per item, lock terurut, validasi saldo)
CREATE OR REPLACE FUNCTION public.reverse_goods_receipt(p_receipt_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_receipt RECORD;
    v_mov_id UUID;
    v_mov_number TEXT;
    v_item_req RECORD;
    v_line RECORD;
    v_current_stock NUMERIC;
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun pengguna dinonaktifkan.' USING ERRCODE = '42501';
    END IF;

    IF v_caller_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak membatalkan penerimaan barang.' USING ERRCODE = '42501';
    END IF;

    IF p_reason IS NULL OR trim(p_reason) = '' THEN
        RAISE EXCEPTION 'Alasan pembatalan (reversal) wajib diisi untuk audit trail.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_receipt FROM public.goods_receipts WHERE id = p_receipt_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Penerimaan barang tidak ditemukan.';
    END IF;

    IF v_receipt.status != 'POSTED' THEN
        RAISE EXCEPTION 'Hanya penerimaan barang berstatus POSTED yang dapat di-reversal.';
    END IF;

    -- Tandai session variable bahwa kita berada di dalam RPC reverse_goods_receipt (Temuan 3)
    PERFORM set_config('app.invoking_rpc', 'reverse_goods_receipt', true);

    -- 1. Agregasi kuantitas total per item yang akan ditarik kembali
    -- 2. Lock item rows dalam urutan konsisten (ORDER BY item_id ASC) untuk mencegah deadlocks (Temuan 5)
    FOR v_item_req IN 
        SELECT 
            l.item_id,
            SUM(l.base_quantity) AS total_base_qty,
            i.name AS item_name
        FROM public.goods_receipt_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.receipt_id = p_receipt_id
        GROUP BY l.item_id, i.name
        ORDER BY l.item_id ASC
    LOOP
        PERFORM 1 FROM public.items WHERE id = v_item_req.item_id FOR UPDATE;

        SELECT stock_on_hand INTO v_current_stock 
        FROM public.v_stock_balances 
        WHERE item_id = v_item_req.item_id AND location_id = v_receipt.destination_location_id;

        IF COALESCE(v_current_stock, 0) < v_item_req.total_base_qty THEN
            RAISE EXCEPTION 'Tidak dapat melakukan reversal: stok "%" di Gudang sudah terpakai/berkurang (Tersedia: %, Diperlukan: %).', 
                v_item_req.item_name, COALESCE(v_current_stock, 0), v_item_req.total_base_qty;
        END IF;
    END LOOP;

    -- Update Status Menjadi VOID
    UPDATE public.goods_receipts 
    SET status = 'VOID', updated_at = now(), notes = COALESCE(notes, '') || ' [VOID: ' || p_reason || ']'
    WHERE id = p_receipt_id;

    -- Catat Movement Kompensasi Pengurang (Reversal)
    v_mov_number := 'MOV-REV-RCV-' || to_char(now(), 'YYYYMMDD-HH24MISS') || '-' || substring(p_receipt_id::text, 1, 6);

    INSERT INTO public.inventory_movements (
        movement_number, movement_type, from_location_id, to_location_id,
        reference_type, reference_id, created_by, occurred_at, notes
    ) VALUES (
        v_mov_number, 'GOODS_RECEIPT_REVERSAL', v_receipt.destination_location_id, NULL,
        'GOODS_RECEIPT', p_receipt_id, auth.uid(), now(), 'Reversal penerimaan: ' || p_reason
    ) RETURNING id INTO v_mov_id;

    FOR v_line IN SELECT * FROM public.goods_receipt_lines WHERE receipt_id = p_receipt_id ORDER BY id LOOP
        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        ) VALUES (
            v_mov_id, v_line.item_id, v_line.received_quantity, v_line.received_unit_id,
            v_line.base_quantity, v_line.unit_cost_base
        );
    END LOOP;

    RETURN jsonb_build_object('success', true, 'reversal_movement_number', v_mov_number);
END;
$$;

-- C. Eksekusi Transfer Internal Atomik (Gudang Utama -> Area Bar)
CREATE OR REPLACE FUNCTION public.execute_internal_transfer(
    p_item_id UUID,
    p_quantity NUMERIC,
    p_unit_id UUID,
    p_from_loc_code TEXT,
    p_to_loc_code TEXT,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_from_loc_id UUID;
    v_to_loc_id UUID;
    v_base_unit_id UUID;
    v_conv_factor NUMERIC := 1;
    v_base_qty NUMERIC;
    v_current_stock NUMERIC;
    v_mov_id UUID;
    v_mov_number TEXT;
    v_cost_snapshot NUMERIC;
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun pengguna dinonaktifkan.' USING ERRCODE = '42501';
    END IF;

    IF p_quantity <= 0 THEN
        RAISE EXCEPTION 'Kuantitas transfer harus lebih besar dari 0.';
    END IF;

    SELECT id INTO v_from_loc_id FROM public.storage_locations WHERE code = p_from_loc_code AND is_active = true;
    SELECT id INTO v_to_loc_id FROM public.storage_locations WHERE code = p_to_loc_code AND is_active = true;

    IF v_from_loc_id IS NULL OR v_to_loc_id IS NULL THEN
        RAISE EXCEPTION 'Lokasi asal (%) atau tujuan (%) tidak valid.', p_from_loc_code, p_to_loc_code;
    END IF;

    IF v_from_loc_id = v_to_loc_id THEN
        RAISE EXCEPTION 'Lokasi asal dan tujuan tidak boleh sama.';
    END IF;

    -- Lock Item Row Secara Eksplisit (Mencegah Deadlock & Concurrency Race Condition)
    SELECT base_unit_id, default_unit_cost INTO v_base_unit_id, v_cost_snapshot 
    FROM public.items WHERE id = p_item_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Item tidak ditemukan.';
    END IF;

    IF p_unit_id != v_base_unit_id THEN
        SELECT multiplier INTO v_conv_factor 
        FROM public.item_unit_conversions 
        WHERE item_id = p_item_id AND from_unit_id = p_unit_id;

        IF v_conv_factor IS NULL THEN
            RAISE EXCEPTION 'Konversi satuan tidak ditemukan untuk item ini.';
        END IF;
    END IF;

    v_base_qty := p_quantity * v_conv_factor;

    -- Hard Block Negative Stock: Cek Saldo Asal
    SELECT stock_on_hand INTO v_current_stock
    FROM public.v_stock_balances
    WHERE item_id = p_item_id AND location_id = v_from_loc_id;

    IF COALESCE(v_current_stock, 0) < v_base_qty THEN
        RAISE EXCEPTION 'Stok di lokasi asal tidak mencukupi (Tersedia: %, Diminta: %).', COALESCE(v_current_stock, 0), v_base_qty;
    END IF;

    -- Buat Ledger Movement Tunggal Berpasangan (Double-Entry Atomik)
    v_mov_number := 'MOV-TRF-' || to_char(now(), 'YYYYMMDD-HH24MISS') || '-' || substring(gen_random_uuid()::text, 1, 4);

    INSERT INTO public.inventory_movements (
        movement_number,
        movement_type,
        from_location_id,
        to_location_id,
        reference_type,
        reference_id,
        created_by,
        occurred_at,
        notes
    ) VALUES (
        v_mov_number,
        'INTERNAL_TRANSFER',
        v_from_loc_id,
        v_to_loc_id,
        'INTERNAL_TRANSFER',
        NULL,
        auth.uid(),
        now(),
        p_notes
    ) RETURNING id INTO v_mov_id;

    INSERT INTO public.inventory_movement_lines (
        movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
    ) VALUES (
        v_mov_id, p_item_id, p_quantity, p_unit_id, v_base_qty, v_cost_snapshot
    );

    RETURN jsonb_build_object('success', true, 'movement_number', v_mov_number, 'transferred_base_qty', v_base_qty);
END;
$$;

-- D. Posting Laporan Shift Barista secara Atomik, Tervalidasi & Idempoten (Temuan 4, 8, 9)
CREATE OR REPLACE FUNCTION public.submit_shift_report(p_report_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_report RECORD;
    v_bar_loc_id UUID;
    v_sold_mov_id UUID;
    v_calib_mov_id UUID;
    v_waste_mov_id UUID;
    v_date_str TEXT;
    v_has_sold BOOLEAN := false;
    v_has_calib BOOLEAN := false;
    v_has_waste BOOLEAN := false;
    v_line RECORD;
    v_total_deduction NUMERIC;
    v_current_bar_stock NUMERIC;
    v_actual_transfers NUMERIC;
    v_needed_transfer NUMERIC;
    v_allocated_so_far NUMERIC;
    v_trf RECORD;
    v_already_allocated NUMERIC;
    v_avail_in_trf NUMERIC;
    v_alloc_qty NUMERIC;
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
BEGIN
    -- 1. Validasi Autentikasi & Caller Profile
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun pengguna dinonaktifkan.' USING ERRCODE = '42501';
    END IF;

    -- 2. Lock Header Shift Report (Mencegah Double Submission Bersamaan)
    SELECT * INTO v_report FROM public.shift_reports WHERE id = p_report_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan shift tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    -- 3. Validasi Kepemilikan Dokumen (Hanya Barista Penanggung Jawab atau active ADMIN)
    IF v_report.incharge_id != auth.uid() AND v_caller_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: Anda tidak memiliki wewenang untuk men-submit laporan shift milik pengguna lain.' USING ERRCODE = '42501';
    END IF;

    IF v_report.status != 'DRAFT' THEN
        RAISE EXCEPTION 'Laporan shift sudah berstatus % dan tidak dapat di-submit ulang.', v_report.status;
    END IF;

    SELECT id INTO v_bar_loc_id FROM public.storage_locations WHERE code = 'BAR_OPS' AND is_active = true;
    IF v_bar_loc_id IS NULL THEN
        RAISE EXCEPTION 'Lokasi BAR_OPS belum dikonfigurasi atau tidak aktif.';
    END IF;

    -- 4. Kunci Semua Lines Laporan Ini Secara Eksplisit (Temuan 9: Mencegah Concurrent Edit Saat Submit)
    PERFORM 1 FROM public.shift_report_lines WHERE shift_report_id = p_report_id ORDER BY item_id ASC FOR UPDATE;

    -- 5. Validasi Integritas Setiap Baris Item:
    FOR v_line IN 
        SELECT l.*, i.name as item_name, i.base_unit_id, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id 
        ORDER BY l.item_id ASC 
    LOOP
        -- Row lock item master dalam urutan konsisten terurut (mencegah deadlocks)
        PERFORM 1 FROM public.items WHERE id = v_line.item_id FOR UPDATE;

        -- Revisi 3: Alokasi & Rekonsiliasi Transfer Antar-Shift dengan Proteksi Konkurensi
        IF (v_line.incoming_1_qty + v_line.incoming_2_qty) > 0 THEN
            v_needed_transfer := v_line.incoming_1_qty + v_line.incoming_2_qty;
            v_allocated_so_far := 0;

            -- Kunci transfer movements pada hari laporan secara deterministik untuk mencegah race conditions
            FOR v_trf IN
                SELECT m.id AS movement_id, ml.base_quantity
                FROM public.inventory_movements m
                JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
                WHERE m.movement_type = 'INTERNAL_TRANSFER' 
                  AND m.to_location_id = v_bar_loc_id
                  AND ml.item_id = v_line.item_id
                  AND m.occurred_at::date = v_report.report_date
                ORDER BY m.id ASC
                FOR UPDATE OF m
            LOOP
                SELECT COALESCE(SUM(allocated_quantity), 0) INTO v_already_allocated
                FROM public.shift_transfer_allocations
                WHERE movement_id = v_trf.movement_id AND item_id = v_line.item_id;

                v_avail_in_trf := v_trf.base_quantity - v_already_allocated;

                IF v_avail_in_trf > 0 THEN
                    v_alloc_qty := LEAST(v_avail_in_trf, (v_needed_transfer - v_allocated_so_far));
                    
                    INSERT INTO public.shift_transfer_allocations (
                        shift_report_id, movement_id, item_id, allocated_quantity
                    ) VALUES (
                        p_report_id, v_trf.movement_id, v_line.item_id, v_alloc_qty
                    );

                    v_allocated_so_far := v_allocated_so_far + v_alloc_qty;
                    IF v_allocated_so_far >= v_needed_transfer THEN
                        EXIT;
                    END IF;
                END IF;
            END LOOP;

            IF v_allocated_so_far < v_needed_transfer THEN
                RAISE EXCEPTION 'Incoming item "%" yang dilaporkan (%) melebihi kuantitas transfer gudang yang belum dialokasikan pada tanggal % (Tersedia dialokasikan: %). Harap catat surat jalan transfer gudang terlebih dahulu.',
                    v_line.item_name, v_needed_transfer, v_report.report_date, v_allocated_so_far;
            END IF;
        END IF;

        v_total_deduction := v_line.sold_qty + v_line.calibration_qty + v_line.waste_qty;

        IF v_total_deduction > 0 THEN
            -- Ambil saldo real-time bar saat ini
            SELECT stock_on_hand INTO v_current_bar_stock
            FROM public.v_stock_balances
            WHERE item_id = v_line.item_id AND location_id = v_bar_loc_id;

            -- Hard Block: Stok bar tidak boleh menjadi minus
            IF COALESCE(v_current_bar_stock, 0) < v_total_deduction THEN
                RAISE EXCEPTION 'Stok tidak mencukupi di Area Bar untuk item "%" (Sisa fisik di bar: %, Total pemakaian shift: %).',
                    v_line.item_name, COALESCE(v_current_bar_stock, 0), v_total_deduction;
            END IF;
        END IF;

        IF v_line.sold_qty > 0 THEN v_has_sold := true; END IF;
        IF v_line.calibration_qty > 0 THEN v_has_calib := true; END IF;
        IF v_line.waste_qty > 0 THEN v_has_waste := true; END IF;
    END LOOP;

    -- Tandai session variable bahwa kita berada di dalam RPC submit_shift_report (Temuan 4)
    PERFORM set_config('app.invoking_rpc', 'submit_shift_report', true);

    -- 6. Update Status Shift Menjadi SUBMITTED
    UPDATE public.shift_reports 
    SET status = 'SUBMITTED', submitted_at = now(), updated_at = now()
    WHERE id = p_report_id;

    v_date_str := to_char(v_report.report_date, 'YYYYMMDD') || '-' || substring(p_report_id::text, 1, 6);

    -- 7. Pembedaan Mutasi: Buat Movement Header Terpisah Berdasarkan Alasan Fisik
    IF v_has_sold THEN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-SOLD-' || v_date_str, 'SOLD_CONSUMPTION', v_bar_loc_id, NULL,
            'SHIFT_REPORT', p_report_id, auth.uid(), now(), 'Konsumsi bahan terjual operasional shift'
        ) RETURNING id INTO v_sold_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT 
            v_sold_mov_id, l.item_id, l.sold_qty, i.base_unit_id, l.sold_qty, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id AND l.sold_qty > 0;
    END IF;

    IF v_has_calib THEN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-CAL-' || v_date_str, 'CALIBRATION', v_bar_loc_id, NULL,
            'SHIFT_REPORT', p_report_id, auth.uid(), now(), 'Pembuangan kalibrasi dial-in mesin espresso/grinder'
        ) RETURNING id INTO v_calib_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT 
            v_calib_mov_id, l.item_id, l.calibration_qty, i.base_unit_id, l.calibration_qty, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id AND l.calibration_qty > 0;
    END IF;

    IF v_has_waste THEN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-WST-' || v_date_str, 'WASTE', v_bar_loc_id, NULL,
            'SHIFT_REPORT', p_report_id, auth.uid(), now(), 'Bahan tumpah atau rusak di area bar operasional'
        ) RETURNING id INTO v_waste_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT 
            v_waste_mov_id, l.item_id, l.waste_qty, i.base_unit_id, l.waste_qty, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id AND l.waste_qty > 0;
    END IF;

    RETURN jsonb_build_object(
        'success', true, 
        'report_id', p_report_id, 
        'sold_mov_id', v_sold_mov_id,
        'calib_mov_id', v_calib_mov_id,
        'waste_mov_id', v_waste_mov_id
    );
END;
$$;

-- Hak Akses Eksekusi RPC (Revoke PUBLIC, Grant Authenticated)
REVOKE ALL ON FUNCTION public.post_goods_receipt(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.post_goods_receipt(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.reverse_goods_receipt(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reverse_goods_receipt(UUID, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.execute_internal_transfer(UUID, NUMERIC, UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.execute_internal_transfer(UUID, NUMERIC, UUID, TEXT, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_shift_report(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_shift_report(UUID) TO authenticated;

-- ==============================================================================
-- 9. Seed Data Awal (Storage Locations, Shifts, Standard Units)
-- ==============================================================================

INSERT INTO public.storage_locations (code, name, description) VALUES
('WH_MAIN', 'Gudang Utama', 'Penyimpanan utama bahan baku buffer dan penerimaan vendor'),
('BAR_OPS', 'Area Bar Operasional', 'Penyimpanan meja bar untuk operasional peracikan shift harian')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.shifts (code, name, start_time, end_time) VALUES
('SHIFT_1', 'Shift 1 (Pagi)', '07:00:00', '15:00:00'),
('SHIFT_2', 'Shift 2 (Sore)', '15:00:00', '23:00:00')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.units (name, symbol) VALUES
('Gram', 'gr'),
('Mililiter', 'ml'),
('Pieces', 'pcs'),
('Pack', 'pack'),
('Kaleng', 'kaleng'),
('Botol', 'botol')
ON CONFLICT (symbol) DO NOTHING;
