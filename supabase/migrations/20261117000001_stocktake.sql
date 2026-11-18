-- ==============================================================================
-- Rahardjo Coffee — Stok Opname Fisik
-- Migration: 20261117000001_stocktake.sql
-- Selisih hitungan fisik menjadi mutasi. Saldo tidak ditimpa diam-diam.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.stocktakes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    location_id UUID NOT NULL REFERENCES public.storage_locations(id) ON DELETE RESTRICT,
    counted_on DATE NOT NULL DEFAULT CURRENT_DATE,
    status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'POSTED')),
    reason TEXT NOT NULL CHECK (char_length(btrim(reason)) > 0),
    created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
    posted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stocktake_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    stocktake_id UUID NOT NULL REFERENCES public.stocktakes(id) ON DELETE RESTRICT,
    item_id UUID NOT NULL REFERENCES public.items(id) ON DELETE RESTRICT,
    system_qty NUMERIC NOT NULL CHECK (system_qty >= 0),
    counted_qty NUMERIC NOT NULL CHECK (counted_qty >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_stocktake_lines_item UNIQUE (stocktake_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_stocktakes_location ON public.stocktakes(location_id, counted_on);
CREATE INDEX IF NOT EXISTS idx_stocktakes_status ON public.stocktakes(status);
CREATE INDEX IF NOT EXISTS idx_stocktake_lines_stocktake ON public.stocktake_lines(stocktake_id);
CREATE INDEX IF NOT EXISTS idx_stocktake_lines_item ON public.stocktake_lines(item_id);

-- Posting DRAFT -> POSTED hanya lewat post_stocktake(). Hapus ditolak.
CREATE OR REPLACE FUNCTION public.check_stocktake_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Stok opname tidak boleh dihapus.' USING ERRCODE = '42501';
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

DROP TRIGGER IF EXISTS trg_stocktakes_immutable ON public.stocktakes;
CREATE TRIGGER trg_stocktakes_immutable
BEFORE INSERT OR UPDATE OR DELETE ON public.stocktakes
FOR EACH ROW EXECUTE FUNCTION public.check_stocktake_immutable();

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
        RAISE EXCEPTION 'Baris stok opname tidak boleh dihapus.' USING ERRCODE = '42501';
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

DROP TRIGGER IF EXISTS trg_stocktake_lines_immutable ON public.stocktake_lines;
CREATE TRIGGER trg_stocktake_lines_immutable
BEFORE INSERT OR UPDATE OR DELETE ON public.stocktake_lines
FOR EACH ROW EXECUTE FUNCTION public.check_stocktake_lines_immutable();

ALTER TABLE public.stocktakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stocktake_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stocktakes_select" ON public.stocktakes
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY "stocktakes_insert" ON public.stocktakes
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND status = 'DRAFT'
        AND created_by = auth.uid()
    );

CREATE POLICY "stocktakes_update" ON public.stocktakes
    FOR UPDATE TO authenticated
    USING (public.get_current_user_role() = 'ADMIN' AND status = 'DRAFT')
    WITH CHECK (public.get_current_user_role() = 'ADMIN' AND status = 'DRAFT');

CREATE POLICY "stocktakes_delete" ON public.stocktakes
    FOR DELETE TO authenticated
    USING (false);

CREATE POLICY "stocktake_lines_select" ON public.stocktake_lines
    FOR SELECT TO authenticated
    USING (true);

CREATE POLICY "stocktake_lines_insert" ON public.stocktake_lines
    FOR INSERT TO authenticated
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND EXISTS (
            SELECT 1 FROM public.stocktakes s
            WHERE s.id = stocktake_id AND s.status = 'DRAFT'
        )
    );

CREATE POLICY "stocktake_lines_update" ON public.stocktake_lines
    FOR UPDATE TO authenticated
    USING (
        public.get_current_user_role() = 'ADMIN'
        AND EXISTS (
            SELECT 1 FROM public.stocktakes s
            WHERE s.id = stocktake_id AND s.status = 'DRAFT'
        )
    )
    WITH CHECK (
        public.get_current_user_role() = 'ADMIN'
        AND EXISTS (
            SELECT 1 FROM public.stocktakes s
            WHERE s.id = stocktake_id AND s.status = 'DRAFT'
        )
    );

CREATE POLICY "stocktake_lines_delete" ON public.stocktake_lines
    FOR DELETE TO authenticated
    USING (false);

REVOKE ALL ON public.stocktakes FROM PUBLIC, anon;
REVOKE ALL ON public.stocktake_lines FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.stocktakes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.stocktake_lines TO authenticated;
REVOKE DELETE ON public.stocktakes FROM authenticated;
REVOKE DELETE ON public.stocktake_lines FROM authenticated;

-- Posting stok opname. system_qty di baris tidak dipercaya: dihitung ulang dari mutasi.
CREATE OR REPLACE FUNCTION public.post_stocktake(p_stocktake_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_stocktake RECORD;
    v_line RECORD;
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
    v_system NUMERIC;
    v_delta NUMERIC;
    v_has_prior BOOLEAN;
    v_cost NUMERIC;
    v_result NUMERIC;
    v_open_items UUID[] := ARRAY[]::UUID[];
    v_open_units UUID[] := ARRAY[]::UUID[];
    v_open_qty NUMERIC[] := ARRAY[]::NUMERIC[];
    v_open_costs NUMERIC[] := ARRAY[]::NUMERIC[];
    v_inc_items UUID[] := ARRAY[]::UUID[];
    v_inc_units UUID[] := ARRAY[]::UUID[];
    v_inc_qty NUMERIC[] := ARRAY[]::NUMERIC[];
    v_inc_costs NUMERIC[] := ARRAY[]::NUMERIC[];
    v_dec_items UUID[] := ARRAY[]::UUID[];
    v_dec_units UUID[] := ARRAY[]::UUID[];
    v_dec_qty NUMERIC[] := ARRAY[]::NUMERIC[];
    v_dec_costs NUMERIC[] := ARRAY[]::NUMERIC[];
    v_open_mov UUID;
    v_inc_mov UUID;
    v_dec_mov UUID;
    v_open_number TEXT;
    v_inc_number TEXT;
    v_dec_number TEXT;
    v_index INTEGER;
    v_suffix TEXT;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles
    WHERE id = auth.uid();

    IF v_caller_role IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: profil pengguna tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun pengguna dinonaktifkan.' USING ERRCODE = '42501';
    END IF;

    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak memposting stok opname.' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO v_stocktake
    FROM public.stocktakes
    WHERE id = p_stocktake_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Stok opname tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_stocktake.status IS DISTINCT FROM 'DRAFT' THEN
        RAISE EXCEPTION 'Stok opname sudah berstatus % dan tidak dapat diposting ulang.', v_stocktake.status;
    END IF;

    IF v_stocktake.reason IS NULL OR char_length(btrim(v_stocktake.reason)) = 0 THEN
        RAISE EXCEPTION 'Alasan stok opname wajib diisi.' USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.storage_locations WHERE id = v_stocktake.location_id) THEN
        RAISE EXCEPTION 'Lokasi stok opname tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.stocktake_lines WHERE stocktake_id = p_stocktake_id) THEN
        RAISE EXCEPTION 'Stok opname harus memiliki minimal satu baris hitungan.' USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.stocktake_lines
    WHERE stocktake_id = p_stocktake_id
    ORDER BY item_id
    FOR UPDATE;

    PERFORM 1
    FROM public.items
    WHERE id IN (
        SELECT item_id FROM public.stocktake_lines WHERE stocktake_id = p_stocktake_id
    )
    ORDER BY id
    FOR UPDATE;

    FOR v_line IN
        SELECT l.item_id, l.system_qty, l.counted_qty, i.name AS item_name, i.base_unit_id
        FROM public.stocktake_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.stocktake_id = p_stocktake_id
        ORDER BY l.item_id
    LOOP
        SELECT COALESCE(SUM(
                CASE WHEN m.to_location_id = v_stocktake.location_id THEN ml.base_quantity ELSE 0 END
            ), 0)
            - COALESCE(SUM(
                CASE WHEN m.from_location_id = v_stocktake.location_id THEN ml.base_quantity ELSE 0 END
            ), 0)
        INTO v_system
        FROM public.inventory_movement_lines ml
        JOIN public.inventory_movements m ON m.id = ml.movement_id
        WHERE ml.item_id = v_line.item_id
          AND (
              m.to_location_id = v_stocktake.location_id
              OR m.from_location_id = v_stocktake.location_id
          );

        v_system := COALESCE(v_system, 0);

        IF v_system < 0 THEN
            RAISE EXCEPTION 'Stok sistem untuk "%" sudah negatif. Kebijakan stok negatif belum ditetapkan, stok opname tidak diposting.', v_line.item_name
                USING ERRCODE = '23514';
        END IF;

        IF v_line.system_qty IS DISTINCT FROM v_system THEN
            RAISE EXCEPTION 'Kuantitas sistem untuk "%" berubah (tersimpan: %, aktual: %). Muat ulang hitungan sebelum posting.',
                v_line.item_name, v_line.system_qty, v_system
                USING ERRCODE = '40001';
        END IF;

        IF v_line.counted_qty < 0 THEN
            RAISE EXCEPTION 'Hasil hitung untuk "%" tidak boleh negatif.', v_line.item_name USING ERRCODE = '23514';
        END IF;

        v_result := v_line.counted_qty;
        IF v_result < 0 THEN
            RAISE EXCEPTION 'Posting stok opname tidak boleh membuat stok "%" di bawah nol.', v_line.item_name
                USING ERRCODE = '23514';
        END IF;

        v_delta := v_line.counted_qty - v_system;
        IF v_delta = 0 THEN
            CONTINUE;
        END IF;

        IF v_delta < 0 AND (v_system + v_delta) < 0 THEN
            RAISE EXCEPTION 'Posting stok opname tidak boleh membuat stok "%" di bawah nol.', v_line.item_name
                USING ERRCODE = '23514';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM public.inventory_movement_lines ml
            JOIN public.inventory_movements m ON m.id = ml.movement_id
            WHERE ml.item_id = v_line.item_id
              AND (
                  m.to_location_id = v_stocktake.location_id
                  OR m.from_location_id = v_stocktake.location_id
              )
        ) INTO v_has_prior;

        SELECT grl.unit_cost_base
        INTO v_cost
        FROM public.goods_receipt_lines grl
        JOIN public.goods_receipts gr ON gr.id = grl.receipt_id
        WHERE grl.item_id = v_line.item_id
          AND gr.status = 'POSTED'
        ORDER BY gr.received_date DESC, gr.created_at DESC, grl.created_at DESC, grl.id DESC
        LIMIT 1;

        IF NOT FOUND THEN
            v_cost := 0;
        END IF;
        v_cost := COALESCE(v_cost, 0);

        IF v_delta > 0 AND NOT v_has_prior THEN
            v_open_items := array_append(v_open_items, v_line.item_id);
            v_open_units := array_append(v_open_units, v_line.base_unit_id);
            v_open_qty := array_append(v_open_qty, v_delta);
            v_open_costs := array_append(v_open_costs, v_cost);
        ELSIF v_delta > 0 THEN
            v_inc_items := array_append(v_inc_items, v_line.item_id);
            v_inc_units := array_append(v_inc_units, v_line.base_unit_id);
            v_inc_qty := array_append(v_inc_qty, v_delta);
            v_inc_costs := array_append(v_inc_costs, v_cost);
        ELSE
            v_dec_items := array_append(v_dec_items, v_line.item_id);
            v_dec_units := array_append(v_dec_units, v_line.base_unit_id);
            v_dec_qty := array_append(v_dec_qty, abs(v_delta));
            v_dec_costs := array_append(v_dec_costs, v_cost);
        END IF;
    END LOOP;

    PERFORM set_config('app.invoking_rpc', 'post_stocktake', true);

    UPDATE public.stocktakes
    SET status = 'POSTED',
        posted_at = now(),
        updated_at = now()
    WHERE id = p_stocktake_id;

    v_suffix := substring(replace(p_stocktake_id::text, '-', ''), 1, 12);

    -- Satu header per arah. Saldo awal punya tipe sendiri karena movement_type ada di header.
    IF cardinality(v_open_items) > 0 THEN
        v_open_number := 'MOV-OPN-' || to_char(v_stocktake.counted_on, 'YYYYMMDD') || '-' || v_suffix;
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            v_open_number, 'OPENING_BALANCE', NULL, v_stocktake.location_id,
            'STOCKTAKE', p_stocktake_id, auth.uid(), now(), 'Stok opname: ' || v_stocktake.reason
        ) RETURNING id INTO v_open_mov;

        FOR v_index IN 1 .. cardinality(v_open_items) LOOP
            IF v_open_qty[v_index] <= 0 THEN
                RAISE EXCEPTION 'Kuantitas mutasi stok opname harus lebih besar dari 0.' USING ERRCODE = '23514';
            END IF;
            INSERT INTO public.inventory_movement_lines (
                movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
            ) VALUES (
                v_open_mov, v_open_items[v_index], v_open_qty[v_index], v_open_units[v_index],
                v_open_qty[v_index], v_open_costs[v_index]
            );
        END LOOP;
    END IF;

    IF cardinality(v_inc_items) > 0 THEN
        v_inc_number := 'MOV-ADJ-IN-' || to_char(v_stocktake.counted_on, 'YYYYMMDD') || '-' || v_suffix;
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            v_inc_number, 'STOCKTAKE_ADJUSTMENT', NULL, v_stocktake.location_id,
            'STOCKTAKE', p_stocktake_id, auth.uid(), now(), 'Stok opname: ' || v_stocktake.reason
        ) RETURNING id INTO v_inc_mov;

        FOR v_index IN 1 .. cardinality(v_inc_items) LOOP
            IF v_inc_qty[v_index] <= 0 THEN
                RAISE EXCEPTION 'Kuantitas mutasi stok opname harus lebih besar dari 0.' USING ERRCODE = '23514';
            END IF;
            INSERT INTO public.inventory_movement_lines (
                movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
            ) VALUES (
                v_inc_mov, v_inc_items[v_index], v_inc_qty[v_index], v_inc_units[v_index],
                v_inc_qty[v_index], v_inc_costs[v_index]
            );
        END LOOP;
    END IF;

    IF cardinality(v_dec_items) > 0 THEN
        v_dec_number := 'MOV-ADJ-OUT-' || to_char(v_stocktake.counted_on, 'YYYYMMDD') || '-' || v_suffix;
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            v_dec_number, 'STOCKTAKE_ADJUSTMENT', v_stocktake.location_id, NULL,
            'STOCKTAKE', p_stocktake_id, auth.uid(), now(), 'Stok opname: ' || v_stocktake.reason
        ) RETURNING id INTO v_dec_mov;

        FOR v_index IN 1 .. cardinality(v_dec_items) LOOP
            IF v_dec_qty[v_index] <= 0 THEN
                RAISE EXCEPTION 'Kuantitas mutasi stok opname harus lebih besar dari 0.' USING ERRCODE = '23514';
            END IF;
            INSERT INTO public.inventory_movement_lines (
                movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
            ) VALUES (
                v_dec_mov, v_dec_items[v_index], v_dec_qty[v_index], v_dec_units[v_index],
                v_dec_qty[v_index], v_dec_costs[v_index]
            );
        END LOOP;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'stocktake_id', p_stocktake_id,
        'opening_movement_number', v_open_number,
        'increase_movement_number', v_inc_number,
        'decrease_movement_number', v_dec_number
    );
END;
$$;

REVOKE ALL ON FUNCTION public.post_stocktake(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.post_stocktake(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.post_stocktake(UUID) TO authenticated;
