-- ==============================================================================
-- Koreksi laporan shift SUBMITTED yang bisa dilacak.
-- Bukan timpa diam-diam: baris lama disimpan di shift_report_corrections,
-- efek stok pemakaian lama dibalik, lalu pemakaian baru diposting.
-- Omzet tidak diubah. Hanya ADMIN aktif yang boleh memanggil RPC.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.shift_report_corrections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_report_id UUID NOT NULL REFERENCES public.shift_reports(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    corrected_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    before_snapshot JSONB NOT NULL,
    after_snapshot JSONB NOT NULL,
    CONSTRAINT check_correction_reason_not_blank CHECK (char_length(btrim(reason)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_shift_corrections_report
    ON public.shift_report_corrections (shift_report_id, created_at);

ALTER TABLE public.shift_report_corrections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.shift_report_corrections FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.shift_report_corrections TO authenticated;

CREATE POLICY "shift_corrections_select" ON public.shift_report_corrections
    FOR SELECT TO authenticated
    USING (true);

-- Tidak ada policy INSERT/UPDATE/DELETE. Penulisan hanya lewat SECURITY DEFINER.
-- Trigger ini menolak UPDATE/DELETE bahkan untuk pemilik tabel.
CREATE OR REPLACE FUNCTION public.prevent_shift_correction_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Riwayat koreksi laporan shift tidak boleh diubah atau dihapus.'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_shift_corrections_immutable ON public.shift_report_corrections;
CREATE TRIGGER trg_shift_corrections_immutable
BEFORE UPDATE OR DELETE ON public.shift_report_corrections
FOR EACH ROW EXECUTE FUNCTION public.prevent_shift_correction_mutation();

-- Submit tetap satu movement per tipe (catatan bukan koreksi).
-- Movement koreksi memakai awalan catatan KOREKSI: sehingga boleh lebih dari satu.
DROP INDEX IF EXISTS public.uq_shift_movements;
CREATE UNIQUE INDEX uq_shift_movements
    ON public.inventory_movements (reference_id, movement_type)
    WHERE reference_type = 'SHIFT_REPORT'
      AND COALESCE(notes, '') NOT LIKE 'KOREKSI:%';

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
        ELSIF OLD.status = 'SUBMITTED' AND NEW.status = 'LOCKED' THEN
            NULL;
        ELSIF OLD.status = 'SUBMITTED' AND NEW.status = 'SUBMITTED' THEN
            IF CURRENT_USER NOT IN ('postgres', 'supabase_admin')
               OR current_setting('app.invoking_rpc', true) IS DISTINCT FROM 'correct_shift_report' THEN
                RAISE EXCEPTION 'Laporan shift yang sudah SUBMITTED tidak dapat diubah kembali ke status %.', NEW.status USING ERRCODE = '42501';
            END IF;
            IF NEW.id IS DISTINCT FROM OLD.id
               OR NEW.report_date IS DISTINCT FROM OLD.report_date
               OR NEW.shift_id IS DISTINCT FROM OLD.shift_id
               OR NEW.incharge_id IS DISTINCT FROM OLD.incharge_id
               OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
               OR NEW.created_at IS DISTINCT FROM OLD.created_at
               OR NEW.status IS DISTINCT FROM OLD.status THEN
                RAISE EXCEPTION 'Koreksi laporan SUBMITTED hanya boleh mengubah catatan.' USING ERRCODE = '42501';
            END IF;
        ELSIF OLD.status = 'SUBMITTED' THEN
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

    IF v_parent_status = 'SUBMITTED'
       AND CURRENT_USER IN ('postgres', 'supabase_admin')
       AND current_setting('app.invoking_rpc', true) = 'correct_shift_report' THEN
        IF TG_OP <> 'UPDATE' THEN
            RAISE EXCEPTION 'Koreksi hanya boleh mengubah baris yang sudah ada.' USING ERRCODE = '42501';
        END IF;
        IF OLD.item_id IS DISTINCT FROM NEW.item_id THEN
            RAISE EXCEPTION 'Item pada baris laporan shift tidak boleh diganti saat koreksi.' USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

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

CREATE OR REPLACE FUNCTION public.correct_shift_report(
    p_report_id UUID,
    p_lines JSONB,
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
    v_caller_role TEXT;
    v_caller_is_active BOOLEAN;
    v_report RECORD;
    v_bar_loc_id UUID;
    v_reason TEXT;
    v_lines JSONB;
    v_notes TEXT;
    v_notes_provided BOOLEAN := false;
    v_elem RECORD;
    v_item_id UUID;
    v_seen UUID[] := ARRAY[]::UUID[];
    v_key TEXT;
    v_raw JSONB;
    v_qty NUMERIC;
    v_vals JSONB;
    v_opening NUMERIC;
    v_in1 NUMERIC;
    v_in2 NUMERIC;
    v_sold NUMERIC;
    v_cal NUMERIC;
    v_waste NUMERIC;
    v_closing NUMERIC;
    v_waste_reason TEXT;
    v_clean JSONB := '[]'::JSONB;
    v_incoming_changed BOOLEAN := false;
    v_old_in1 NUMERIC;
    v_old_in2 NUMERIC;
    v_before JSONB;
    v_after JSONB;
    v_seq INT;
    v_date_str TEXT;
    v_mov_type TEXT;
    v_type_row RECORD;
    v_mov_id UUID;
    v_line RECORD;
    v_total_deduction NUMERIC;
    v_current_bar_stock NUMERIC;
    v_has_sold BOOLEAN := false;
    v_has_calib BOOLEAN := false;
    v_has_waste BOOLEAN := false;
    v_needed_transfer NUMERIC;
    v_allocated_so_far NUMERIC;
    v_trf RECORD;
    v_already_allocated NUMERIC;
    v_avail_in_trf NUMERIC;
    v_alloc_qty NUMERIC;
    v_correction_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL OR v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun tidak aktif atau profil tidak ditemukan.' USING ERRCODE = '42501';
    END IF;

    IF v_caller_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak mengoreksi laporan shift yang sudah disubmit.' USING ERRCODE = '42501';
    END IF;

    v_reason := btrim(COALESCE(p_reason, ''));
    IF v_reason = '' THEN
        RAISE EXCEPTION 'Alasan koreksi wajib diisi.' USING ERRCODE = '22023';
    END IF;
    IF char_length(v_reason) > 500 THEN
        RAISE EXCEPTION 'Alasan koreksi maksimal 500 karakter.' USING ERRCODE = '22023';
    END IF;

    IF p_lines IS NULL OR jsonb_typeof(p_lines) NOT IN ('array', 'object') THEN
        RAISE EXCEPTION 'Format baris koreksi tidak valid.' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_report FROM public.shift_reports WHERE id = p_report_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan shift tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_report.status IS DISTINCT FROM 'SUBMITTED' THEN
        RAISE EXCEPTION 'Hanya laporan shift berstatus SUBMITTED yang dapat dikoreksi (status sekarang: %).', v_report.status
            USING ERRCODE = '42501';
    END IF;

    IF jsonb_typeof(p_lines) = 'array' THEN
        v_lines := p_lines;
        v_notes := v_report.notes;
    ELSE
        IF jsonb_typeof(p_lines->'lines') IS DISTINCT FROM 'array' THEN
            RAISE EXCEPTION 'Format baris koreksi tidak valid.' USING ERRCODE = '22023';
        END IF;
        v_lines := p_lines->'lines';
        v_notes_provided := p_lines ? 'notes';
        IF v_notes_provided THEN
            IF jsonb_typeof(p_lines->'notes') = 'null' THEN
                v_notes := NULL;
            ELSIF jsonb_typeof(p_lines->'notes') = 'string' THEN
                v_notes := NULLIF(btrim(p_lines->>'notes'), '');
            ELSE
                RAISE EXCEPTION 'Catatan koreksi harus berupa teks.' USING ERRCODE = '22023';
            END IF;
        ELSE
            v_notes := v_report.notes;
        END IF;
    END IF;

    IF v_notes IS NOT NULL AND char_length(v_notes) > 500 THEN
        RAISE EXCEPTION 'Catatan maksimal 500 karakter.' USING ERRCODE = '22023';
    END IF;

    SELECT id INTO v_bar_loc_id FROM public.storage_locations WHERE code = 'BAR_OPS' AND is_active = true;
    IF v_bar_loc_id IS NULL THEN
        RAISE EXCEPTION 'Lokasi BAR_OPS belum dikonfigurasi atau tidak aktif.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.shift_report_lines WHERE shift_report_id = p_report_id) THEN
        RAISE EXCEPTION 'Laporan shift tidak memiliki baris.' USING ERRCODE = 'P0002';
    END IF;

    PERFORM 1 FROM public.shift_report_lines
    WHERE shift_report_id = p_report_id
    ORDER BY item_id
    FOR UPDATE;

    PERFORM 1 FROM public.items
    WHERE id IN (SELECT item_id FROM public.shift_report_lines WHERE shift_report_id = p_report_id)
    ORDER BY id
    FOR UPDATE;

    v_before := jsonb_build_object(
        'notes', v_report.notes,
        'lines', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'item_id', l.item_id,
                'opening_qty', l.opening_qty,
                'incoming_1_qty', l.incoming_1_qty,
                'incoming_2_qty', l.incoming_2_qty,
                'sold_qty', l.sold_qty,
                'calibration_qty', l.calibration_qty,
                'waste_qty', l.waste_qty,
                'waste_reason', l.waste_reason,
                'closing_qty', l.closing_qty
            ) ORDER BY l.item_id), '[]'::jsonb)
            FROM public.shift_report_lines l
            WHERE l.shift_report_id = p_report_id
        )
    );

    FOR v_elem IN SELECT jsonb_array_elements(v_lines) AS line LOOP
        IF jsonb_typeof(v_elem.line->'item_id') IS DISTINCT FROM 'string' THEN
            RAISE EXCEPTION 'ID item harus UUID valid.' USING ERRCODE = '22023';
        END IF;
        BEGIN
            v_item_id := (v_elem.line->>'item_id')::uuid;
        EXCEPTION WHEN invalid_text_representation THEN
            RAISE EXCEPTION 'ID item harus UUID valid.' USING ERRCODE = '22023';
        END;

        IF v_item_id = ANY(v_seen) THEN
            RAISE EXCEPTION 'Item yang sama tidak boleh muncul dua kali dalam koreksi.' USING ERRCODE = '22023';
        END IF;
        v_seen := array_append(v_seen, v_item_id);

        IF NOT EXISTS (
            SELECT 1 FROM public.shift_report_lines
            WHERE shift_report_id = p_report_id AND item_id = v_item_id
        ) THEN
            RAISE EXCEPTION 'Item bukan bagian dari laporan shift ini.' USING ERRCODE = '22023';
        END IF;

        v_vals := '{}'::jsonb;
        FOREACH v_key IN ARRAY ARRAY['opening_qty', 'incoming_1_qty', 'incoming_2_qty', 'sold_qty', 'calibration_qty', 'waste_qty'] LOOP
            v_raw := v_elem.line->v_key;
            IF v_raw IS NULL OR jsonb_typeof(v_raw) IS DISTINCT FROM 'number' THEN
                RAISE EXCEPTION 'Kuantitas harus berupa angka.' USING ERRCODE = '22023';
            END IF;
            v_qty := (v_raw #>> '{}')::numeric;
            IF v_qty < 0 THEN
                RAISE EXCEPTION 'Kuantitas tidak boleh negatif.' USING ERRCODE = '22023';
            END IF;
            IF v_qty <> round(v_qty, 3) THEN
                RAISE EXCEPTION 'Kuantitas maksimal 3 angka di belakang koma.' USING ERRCODE = '22023';
            END IF;
            v_vals := v_vals || jsonb_build_object(v_key, v_qty);
        END LOOP;

        v_opening := (v_vals->>'opening_qty')::numeric;
        v_in1 := (v_vals->>'incoming_1_qty')::numeric;
        v_in2 := (v_vals->>'incoming_2_qty')::numeric;
        v_sold := (v_vals->>'sold_qty')::numeric;
        v_cal := (v_vals->>'calibration_qty')::numeric;
        v_waste := (v_vals->>'waste_qty')::numeric;
        v_closing := v_opening + v_in1 + v_in2 - v_sold - v_cal - v_waste;
        IF v_closing < 0 THEN
            RAISE EXCEPTION 'Stok akhir tidak boleh negatif (pemakaian melebihi stok yang tersedia).' USING ERRCODE = '22023';
        END IF;

        IF v_waste > 0 THEN
            v_waste_reason := btrim(COALESCE(v_elem.line->>'waste_reason', ''));
            IF v_waste_reason = '' THEN
                RAISE EXCEPTION 'Alasan rusak/kedaluwarsa wajib diisi jika ada barang rusak.' USING ERRCODE = '22023';
            END IF;
            IF char_length(v_waste_reason) > 200 THEN
                RAISE EXCEPTION 'Alasan rusak maksimal 200 karakter.' USING ERRCODE = '22023';
            END IF;
        ELSE
            v_waste_reason := NULL;
        END IF;

        SELECT incoming_1_qty, incoming_2_qty INTO v_old_in1, v_old_in2
        FROM public.shift_report_lines
        WHERE shift_report_id = p_report_id AND item_id = v_item_id;

        IF v_old_in1 IS DISTINCT FROM v_in1 OR v_old_in2 IS DISTINCT FROM v_in2 THEN
            v_incoming_changed := true;
        END IF;

        v_clean := v_clean || jsonb_build_array(jsonb_build_object(
            'item_id', v_item_id,
            'opening_qty', v_opening,
            'incoming_1_qty', v_in1,
            'incoming_2_qty', v_in2,
            'sold_qty', v_sold,
            'calibration_qty', v_cal,
            'waste_qty', v_waste,
            'waste_reason', v_waste_reason,
            'closing_qty', v_closing
        ));
    END LOOP;

    IF (SELECT count(*) FROM public.shift_report_lines WHERE shift_report_id = p_report_id) <> cardinality(v_seen) THEN
        RAISE EXCEPTION 'Semua baris laporan harus ikut dikoreksi.' USING ERRCODE = '22023';
    END IF;

    PERFORM set_config('app.invoking_rpc', 'correct_shift_report', true);

    -- Net pemakaian yang masih aktif = seluruh outbound tipe ini untuk laporan
    -- dikurangi offset koreksi sebelumnya. Hanya selisih itu yang dikembalikan ke bar,
    -- supaya koreksi kedua tidak mengembalikan stok yang sudah dibalik.
    DROP TABLE IF EXISTS pg_temp.tmp_shift_corr_nets;
    CREATE TEMP TABLE tmp_shift_corr_nets (
        movement_type TEXT NOT NULL,
        item_id UUID NOT NULL,
        qty NUMERIC NOT NULL
    ) ON COMMIT DROP;

    INSERT INTO tmp_shift_corr_nets (movement_type, item_id, qty)
    SELECT p.movement_type, p.item_id, p.qty - COALESCE(r.qty, 0)
    FROM (
        SELECT m.movement_type, ml.item_id, SUM(ml.base_quantity) AS qty
        FROM public.inventory_movements m
        JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
        WHERE m.reference_type = 'SHIFT_REPORT'
          AND m.reference_id = p_report_id
          AND m.movement_type IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED')
          AND m.from_location_id = v_bar_loc_id
        GROUP BY m.movement_type, ml.item_id
    ) p
    LEFT JOIN (
        SELECT substr(m.notes, length('KOREKSI: offset ') + 1) AS movement_type,
               ml.item_id,
               SUM(ml.base_quantity) AS qty
        FROM public.inventory_movements m
        JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
        WHERE m.reference_type = 'SHIFT_REPORT'
          AND m.reference_id = p_report_id
          AND m.to_location_id = v_bar_loc_id
          AND m.notes LIKE 'KOREKSI: offset %'
        GROUP BY 1, ml.item_id
    ) r ON r.movement_type = p.movement_type AND r.item_id = p.item_id;

    IF EXISTS (SELECT 1 FROM tmp_shift_corr_nets WHERE qty < 0) THEN
        RAISE EXCEPTION 'Koreksi stok tidak konsisten: offset melebihi pemakaian yang tercatat.' USING ERRCODE = '22023';
    END IF;

    SELECT count(*) + 1 INTO v_seq
    FROM public.shift_report_corrections
    WHERE shift_report_id = p_report_id;

    v_date_str := to_char(v_report.report_date, 'YYYYMMDD') || '-' || substring(p_report_id::text, 1, 6);

    FOR v_type_row IN
        SELECT DISTINCT movement_type
        FROM tmp_shift_corr_nets
        WHERE qty > 0
        ORDER BY movement_type
    LOOP
        v_mov_type := v_type_row.movement_type;
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-OFF-' || v_seq || '-' || v_mov_type || '-' || v_date_str,
            'STOCKTAKE_ADJUSTMENT',
            NULL,
            v_bar_loc_id,
            'SHIFT_REPORT',
            p_report_id,
            auth.uid(),
            now(),
            'KOREKSI: offset ' || v_mov_type
        ) RETURNING id INTO v_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT v_mov_id, n.item_id, n.qty, i.base_unit_id, n.qty, i.default_unit_cost
        FROM tmp_shift_corr_nets n
        JOIN public.items i ON i.id = n.item_id
        WHERE n.movement_type = v_mov_type AND n.qty > 0;
    END LOOP;

    FOR v_elem IN SELECT jsonb_array_elements(v_clean) AS line LOOP
        UPDATE public.shift_report_lines
        SET opening_qty = (v_elem.line->>'opening_qty')::numeric,
            incoming_1_qty = (v_elem.line->>'incoming_1_qty')::numeric,
            incoming_2_qty = (v_elem.line->>'incoming_2_qty')::numeric,
            sold_qty = (v_elem.line->>'sold_qty')::numeric,
            calibration_qty = (v_elem.line->>'calibration_qty')::numeric,
            waste_qty = (v_elem.line->>'waste_qty')::numeric,
            waste_reason = NULLIF(v_elem.line->>'waste_reason', ''),
            closing_qty = (v_elem.line->>'closing_qty')::numeric
        WHERE shift_report_id = p_report_id
          AND item_id = (v_elem.line->>'item_id')::uuid;
    END LOOP;

    UPDATE public.shift_reports
    SET notes = v_notes
    WHERE id = p_report_id;

    IF v_incoming_changed THEN
        DELETE FROM public.shift_transfer_allocations WHERE shift_report_id = p_report_id;

        FOR v_line IN
            SELECT l.*, i.name AS item_name
            FROM public.shift_report_lines l
            JOIN public.items i ON i.id = l.item_id
            WHERE l.shift_report_id = p_report_id
            ORDER BY l.item_id
        LOOP
            IF (v_line.incoming_1_qty + v_line.incoming_2_qty) > 0 THEN
                v_needed_transfer := v_line.incoming_1_qty + v_line.incoming_2_qty;
                v_allocated_so_far := 0;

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
                    RAISE EXCEPTION 'Incoming item "%" yang dilaporkan (%) melebihi kuantitas transfer gudang yang belum dialokasikan pada tanggal % (Tersedia dialokasikan: %).',
                        v_line.item_name, v_needed_transfer, v_report.report_date, v_allocated_so_far;
                END IF;
            END IF;
        END LOOP;
    END IF;

    FOR v_line IN
        SELECT l.*, i.name AS item_name
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id
        ORDER BY l.item_id
    LOOP
        v_total_deduction := v_line.sold_qty + v_line.calibration_qty + v_line.waste_qty;
        IF v_total_deduction > 0 THEN
            SELECT stock_on_hand INTO v_current_bar_stock
            FROM public.v_stock_balances
            WHERE item_id = v_line.item_id AND location_id = v_bar_loc_id;

            IF COALESCE(v_current_bar_stock, 0) < v_total_deduction THEN
                RAISE EXCEPTION 'Stok tidak mencukupi di Area Bar untuk item "%" (Sisa fisik di bar: %, Total pemakaian shift: %).',
                    v_line.item_name, COALESCE(v_current_bar_stock, 0), v_total_deduction;
            END IF;
        END IF;
        IF v_line.sold_qty > 0 THEN v_has_sold := true; END IF;
        IF v_line.calibration_qty > 0 THEN v_has_calib := true; END IF;
        IF v_line.waste_qty > 0 THEN v_has_waste := true; END IF;
    END LOOP;

    IF v_has_sold THEN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-SOLD-CORR-' || v_seq || '-' || v_date_str,
            'SOLD_CONSUMPTION', v_bar_loc_id, NULL,
            'SHIFT_REPORT', p_report_id, auth.uid(), now(), 'KOREKSI: SOLD_CONSUMPTION'
        ) RETURNING id INTO v_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT v_mov_id, l.item_id, l.sold_qty, i.base_unit_id, l.sold_qty, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id AND l.sold_qty > 0;
    END IF;

    IF v_has_calib THEN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-CAL-CORR-' || v_seq || '-' || v_date_str,
            'CALIBRATION', v_bar_loc_id, NULL,
            'SHIFT_REPORT', p_report_id, auth.uid(), now(), 'KOREKSI: CALIBRATION'
        ) RETURNING id INTO v_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT v_mov_id, l.item_id, l.calibration_qty, i.base_unit_id, l.calibration_qty, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id AND l.calibration_qty > 0;
    END IF;

    IF v_has_waste THEN
        INSERT INTO public.inventory_movements (
            movement_number, movement_type, from_location_id, to_location_id,
            reference_type, reference_id, created_by, occurred_at, notes
        ) VALUES (
            'MOV-WST-CORR-' || v_seq || '-' || v_date_str,
            'WASTE', v_bar_loc_id, NULL,
            'SHIFT_REPORT', p_report_id, auth.uid(), now(), 'KOREKSI: WASTE'
        ) RETURNING id INTO v_mov_id;

        INSERT INTO public.inventory_movement_lines (
            movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
        )
        SELECT v_mov_id, l.item_id, l.waste_qty, i.base_unit_id, l.waste_qty, i.default_unit_cost
        FROM public.shift_report_lines l
        JOIN public.items i ON i.id = l.item_id
        WHERE l.shift_report_id = p_report_id AND l.waste_qty > 0;
    END IF;

    v_after := jsonb_build_object(
        'notes', v_notes,
        'lines', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                'item_id', l.item_id,
                'opening_qty', l.opening_qty,
                'incoming_1_qty', l.incoming_1_qty,
                'incoming_2_qty', l.incoming_2_qty,
                'sold_qty', l.sold_qty,
                'calibration_qty', l.calibration_qty,
                'waste_qty', l.waste_qty,
                'waste_reason', l.waste_reason,
                'closing_qty', l.closing_qty
            ) ORDER BY l.item_id), '[]'::jsonb)
            FROM public.shift_report_lines l
            WHERE l.shift_report_id = p_report_id
        )
    );

    INSERT INTO public.shift_report_corrections (
        shift_report_id, reason, corrected_by, before_snapshot, after_snapshot
    ) VALUES (
        p_report_id, v_reason, auth.uid(), v_before, v_after
    ) RETURNING id INTO v_correction_id;

    PERFORM set_config('app.invoking_rpc', '', true);

    RETURN jsonb_build_object(
        'success', true,
        'report_id', p_report_id,
        'correction_id', v_correction_id,
        'status', 'SUBMITTED'
    );
END;
$fn$;

REVOKE ALL ON FUNCTION public.correct_shift_report(UUID, JSONB, TEXT) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.correct_shift_report(UUID, JSONB, TEXT) TO authenticated;
