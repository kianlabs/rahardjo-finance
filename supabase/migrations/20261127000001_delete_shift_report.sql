-- ==============================================================================
-- Rahardjo Coffee — Penghapusan laporan shift (DRAFT & SUBMITTED) yang atomik
-- Migration: 20261127000001_delete_shift_report.sql
--
-- Tujuan:
--   - Pemilik laporan (BARISTA incharge) dan ADMIN dapat menghapus laporan shift
--     berstatus DRAFT maupun SUBMITTED agar laporan yang salah kirim dapat
--     dibuat ulang dan dikirim ulang untuk tanggal + shift yang sama.
--   - Laporan berstatus LOCKED tetap tidak boleh dihapus.
--   - Penghapusan laporan SUBMITTED berjalan atomik dalam satu transaksi:
--       1. Membalikkan efek stok bersih (inventory_movements) kembali ke BAR_OPS
--          menggunakan movement kompensasi bertipe STOCKTAKE_ADJUSTMENT dengan
--          catatan 'HAPUS: offset <movement_type>' agar tercatat di audit log
--          mutasi stok dan tidak menghitung stok dua kali saat kirim ulang.
--       2. Menghapus alokasi transfer (shift_transfer_allocations) sehingga
--          transfer gudang hari itu dapat dialokasikan ulang saat kirim ulang.
--       3. Menghapus omzet shift (shift_revenues) jika ada.
--       4. Mencatat snapshot lengkap laporan yang dihapus ke tabel audit
--          immutable public.shift_report_deletions.
--       5. Menghapus shift_report_lines dan shift_reports sehingga constraint
--          UNIQUE (report_date, shift_id) terbuka untuk draf baru.
--   - Alur koreksi Admin (correct_shift_report & shift_report_corrections) tetap
--     utuh dan riwayat koreksi tidak dihapus.
--   - get_hpp_month diperbarui untuk mengurangi offset 'HAPUS: offset %' agar
--     HPP tidak terhitung dua kali saat laporan dihapus lalu dikirim ulang.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Tabel audit immutable untuk setiap penghapusan laporan shift
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shift_report_deletions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shift_report_id UUID NOT NULL,
    report_date DATE NOT NULL,
    shift_id UUID NOT NULL REFERENCES public.shifts(id) ON DELETE RESTRICT,
    incharge_id UUID NOT NULL REFERENCES auth.users(id),
    previous_status TEXT NOT NULL CHECK (previous_status IN ('DRAFT', 'SUBMITTED')),
    deleted_by UUID NOT NULL REFERENCES auth.users(id),
    deleted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    reason TEXT CHECK (reason IS NULL OR char_length(reason) <= 500),
    report_snapshot JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shift_deletions_date_shift
    ON public.shift_report_deletions (report_date, shift_id, deleted_at DESC);

CREATE INDEX IF NOT EXISTS idx_shift_deletions_report
    ON public.shift_report_deletions (shift_report_id);

ALTER TABLE public.shift_report_deletions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.shift_report_deletions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.shift_report_deletions TO authenticated;

-- Hanya ADMIN yang dapat membaca snapshot penghapusan (snapshot menyimpan nominal omzet jika ada).
CREATE POLICY "shift_deletions_select_admin" ON public.shift_report_deletions
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE OR REPLACE FUNCTION public.prevent_shift_deletion_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Riwayat penghapusan laporan shift tidak boleh diubah atau dihapus.'
        USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_shift_deletions_immutable ON public.shift_report_deletions;
CREATE TRIGGER trg_shift_deletions_immutable
BEFORE UPDATE OR DELETE ON public.shift_report_deletions
FOR EACH ROW EXECUTE FUNCTION public.prevent_shift_deletion_mutation();

-- ------------------------------------------------------------------------------
-- 2. Lepas ON DELETE RESTRICT pada shift_report_corrections agar riwayat koreksi
--    tetap tersimpan permanen meskipun laporan shift induknya dihapus.
-- ------------------------------------------------------------------------------
ALTER TABLE public.shift_report_corrections
    DROP CONSTRAINT IF EXISTS shift_report_corrections_shift_report_id_fkey;

-- ------------------------------------------------------------------------------
-- 3. Perbarui uq_shift_movements agar movement kompensasi 'HAPUS:%' (satu per
--    tipe konsumsi yang dibalik) tidak bertabrakan dengan index unik.
-- ------------------------------------------------------------------------------
DROP INDEX IF EXISTS public.uq_shift_movements;
CREATE UNIQUE INDEX uq_shift_movements
    ON public.inventory_movements (reference_id, movement_type)
    WHERE reference_type = 'SHIFT_REPORT'
      AND COALESCE(notes, '') NOT LIKE 'KOREKSI:%'
      AND COALESCE(notes, '') NOT LIKE 'HAPUS:%';

-- ------------------------------------------------------------------------------
-- 4. Perbarui trigger immutability agar DELETE pada SUBMITTED hanya diizinkan
--    melalui RPC delete_shift_report() (tidak bisa direct DELETE dari client).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_shift_report_immutable()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status = 'DRAFT' THEN
            RETURN OLD;
        ELSIF OLD.status = 'SUBMITTED'
           AND CURRENT_USER IN ('postgres', 'supabase_admin')
           AND current_setting('app.invoking_rpc', true) = 'delete_shift_report' THEN
            RETURN OLD;
        ELSE
            RAISE EXCEPTION 'Laporan shift dengan status % tidak boleh dihapus.', OLD.status
                USING ERRCODE = '42501';
        END IF;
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

    IF TG_OP = 'DELETE'
       AND (v_parent_status = 'SUBMITTED' OR v_parent_status IS NULL)
       AND CURRENT_USER IN ('postgres', 'supabase_admin')
       AND current_setting('app.invoking_rpc', true) = 'delete_shift_report' THEN
        RETURN OLD;
    END IF;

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

-- ------------------------------------------------------------------------------
-- 5. Perbarui get_hpp_month agar offset penghapusan ('HAPUS: offset %') juga
--    mengurangi konsumsi bulan yang sama sehingga HPP tidak terhitung ganda.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_hpp_month(p_month DATE)
RETURNS TABLE (
    item_id UUID,
    item_name TEXT,
    consumed_base_qty NUMERIC,
    weighted_average_cost NUMERIC,
    actual_hpp NUMERIC,
    scenario_40 NUMERIC,
    recorded_revenue NUMERIC
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
    v_start DATE;
    v_end DATE;
    v_revenue NUMERIC;
BEGIN
    IF public.get_current_user_role() IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya ADMIN yang berhak membaca HPP.' USING ERRCODE = '42501';
    END IF;
    IF p_month IS NULL THEN
        RAISE EXCEPTION 'Bulan HPP wajib diisi.' USING ERRCODE = '22023';
    END IF;

    v_start := date_trunc('month', p_month)::date;
    v_end := (v_start + INTERVAL '1 month')::date;

    SELECT COALESCE(SUM(sr.amount), 0) INTO v_revenue
    FROM public.shift_revenues sr
    JOIN public.shift_reports r ON r.id = sr.shift_report_id
    WHERE r.report_date >= v_start AND r.report_date < v_end;

    RETURN QUERY
    WITH consumed AS (
        SELECT mv.item_id, SUM(mv.sign * mv.base_quantity) AS qty
        FROM (
            SELECT l.item_id,
                   l.base_quantity,
                   CASE WHEN m.movement_type = 'STOCKTAKE_ADJUSTMENT' THEN -1 ELSE 1 END AS sign,
                   COALESCE(
                       CASE WHEN m.notes LIKE 'KOREKSI:%' OR m.notes LIKE 'HAPUS:%' THEN (
                           SELECT MIN((o.occurred_at AT TIME ZONE 'Asia/Jakarta')::date)
                           FROM public.inventory_movements o
                           WHERE o.reference_type = 'SHIFT_REPORT'
                             AND o.reference_id = m.reference_id
                             AND COALESCE(o.notes, '') NOT LIKE 'KOREKSI:%'
                             AND COALESCE(o.notes, '') NOT LIKE 'HAPUS:%'
                       ) END,
                       (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date
                   ) AS effective_date
            FROM public.inventory_movement_lines l
            JOIN public.inventory_movements m ON m.id = l.movement_id
            WHERE m.movement_type IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED')
               OR (
                   m.movement_type = 'STOCKTAKE_ADJUSTMENT'
                   AND (m.notes LIKE 'KOREKSI: offset %' OR m.notes LIKE 'HAPUS: offset %')
               )
        ) mv
        WHERE mv.effective_date >= v_start
          AND mv.effective_date < v_end
        GROUP BY mv.item_id
        HAVING SUM(mv.sign * mv.base_quantity) <> 0
    ),
    costs AS (
        SELECT gl.item_id,
               SUM(gl.unit_cost_base * gl.base_quantity) / NULLIF(SUM(gl.base_quantity), 0) AS wac
        FROM public.goods_receipt_lines gl
        JOIN public.goods_receipts gr ON gr.id = gl.receipt_id
        WHERE gr.status = 'POSTED'
          AND gr.received_date < v_end
        GROUP BY gl.item_id
    ),
    rows AS (
        SELECT
            c.item_id,
            i.name AS item_name,
            c.qty AS consumed_base_qty,
            costs.wac AS weighted_average_cost,
            CASE WHEN costs.wac IS NULL THEN NULL ELSE c.qty * costs.wac END AS actual_hpp,
            (v_revenue * 0.4) AS scenario_40,
            v_revenue AS recorded_revenue
        FROM consumed c
        JOIN public.items i ON i.id = c.item_id
        LEFT JOIN costs ON costs.item_id = c.item_id
        UNION ALL
        SELECT
            NULL::uuid,
            NULL::text,
            NULL::numeric,
            NULL::numeric,
            NULL::numeric,
            v_revenue * 0.4,
            v_revenue
        WHERE NOT EXISTS (SELECT 1 FROM consumed)
    )
    SELECT
        rows.item_id,
        rows.item_name,
        rows.consumed_base_qty,
        rows.weighted_average_cost,
        rows.actual_hpp,
        rows.scenario_40,
        rows.recorded_revenue
    FROM rows
    ORDER BY rows.item_name NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_hpp_month(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_hpp_month(DATE) TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. RPC delete_shift_report(p_report_id UUID, p_reason TEXT DEFAULT NULL)
--    Atomik: membalik efek stok (jika SUBMITTED), melepas alokasi transfer,
--    menghapus omzet (jika ada), mencatat audit log, lalu menghapus laporan.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_shift_report(
    p_report_id UUID,
    p_reason TEXT DEFAULT NULL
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
    v_revenue_amount NUMERIC;
    v_snapshot JSONB;
    v_date_str TEXT;
    v_type_row RECORD;
    v_mov_type TEXT;
    v_mov_id UUID;
    v_reversed_count INT := 0;
    v_deletion_id UUID;
BEGIN
    -- 1. Validasi Autentikasi & Caller Profile
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_caller_role, v_caller_is_active
    FROM public.profiles WHERE id = auth.uid();

    IF v_caller_role IS NULL OR v_caller_is_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun tidak aktif atau profil tidak ditemukan.' USING ERRCODE = '42501';
    END IF;

    v_reason := NULLIF(btrim(COALESCE(p_reason, '')), '');
    IF v_reason IS NOT NULL AND char_length(v_reason) > 500 THEN
        RAISE EXCEPTION 'Alasan penghapusan maksimal 500 karakter.' USING ERRCODE = '22023';
    END IF;

    -- 2. Lock Header Laporan Shift
    SELECT * INTO v_report FROM public.shift_reports WHERE id = p_report_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan shift tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    -- 3. Validasi Wewenang: pemilik laporan (incharge_id) atau ADMIN aktif
    IF v_report.incharge_id != auth.uid() AND v_caller_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: Anda hanya dapat menghapus laporan shift milik sendiri atau sebagai ADMIN.'
            USING ERRCODE = '42501';
    END IF;

    -- 4. Validasi Status: hanya DRAFT dan SUBMITTED yang boleh dihapus (LOCKED ditolak)
    IF v_report.status NOT IN ('DRAFT', 'SUBMITTED') THEN
        RAISE EXCEPTION 'Laporan shift dengan status % tidak dapat dihapus.', v_report.status
            USING ERRCODE = '42501';
    END IF;

    -- 5. Lock Baris Detail dan Item Master secara deterministik (mencegah deadlock)
    PERFORM 1 FROM public.shift_report_lines
    WHERE shift_report_id = p_report_id
    ORDER BY item_id ASC
    FOR UPDATE;

    PERFORM 1 FROM public.items
    WHERE id IN (SELECT item_id FROM public.shift_report_lines WHERE shift_report_id = p_report_id)
    ORDER BY id ASC
    FOR UPDATE;

    -- 6. Ambil nominal omzet jika ada (untuk snapshot audit sebelum dihapus)
    SELECT amount INTO v_revenue_amount
    FROM public.shift_revenues
    WHERE shift_report_id = p_report_id
    FOR UPDATE;

    -- 7. Simpan snapshot lengkap laporan untuk audit trail
    v_snapshot := jsonb_build_object(
        'notes', v_report.notes,
        'submitted_at', v_report.submitted_at,
        'revenue_amount', v_revenue_amount,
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

    -- 8. Jika status SUBMITTED, balikkan efek stok bersih ke BAR_OPS secara atomik
    IF v_report.status = 'SUBMITTED' THEN
        SELECT id INTO v_bar_loc_id
        FROM public.storage_locations
        WHERE code = 'BAR_OPS' AND is_active = true;

        IF v_bar_loc_id IS NULL THEN
            RAISE EXCEPTION 'Lokasi BAR_OPS belum dikonfigurasi atau tidak aktif.';
        END IF;

        DROP TABLE IF EXISTS pg_temp.tmp_shift_del_nets;
        CREATE TEMP TABLE tmp_shift_del_nets (
            movement_type TEXT NOT NULL,
            item_id UUID NOT NULL,
            qty NUMERIC NOT NULL
        ) ON COMMIT DROP;

        INSERT INTO tmp_shift_del_nets (movement_type, item_id, qty)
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
            SELECT CASE
                       WHEN m.notes LIKE 'KOREKSI: offset %' THEN substr(m.notes, length('KOREKSI: offset ') + 1)
                       WHEN m.notes LIKE 'HAPUS: offset %' THEN substr(m.notes, length('HAPUS: offset ') + 1)
                   END AS movement_type,
                   ml.item_id,
                   SUM(ml.base_quantity) AS qty
            FROM public.inventory_movements m
            JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
            WHERE m.reference_type = 'SHIFT_REPORT'
              AND m.reference_id = p_report_id
              AND m.to_location_id = v_bar_loc_id
              AND (m.notes LIKE 'KOREKSI: offset %' OR m.notes LIKE 'HAPUS: offset %')
            GROUP BY 1, ml.item_id
        ) r ON r.movement_type = p.movement_type AND r.item_id = p.item_id;

        IF EXISTS (SELECT 1 FROM tmp_shift_del_nets WHERE qty < 0) THEN
            RAISE EXCEPTION 'Pembatalan stok tidak konsisten: offset melebihi pemakaian yang tercatat.'
                USING ERRCODE = '22023';
        END IF;

        v_date_str := to_char(v_report.report_date, 'YYYYMMDD') || '-' || substring(p_report_id::text, 1, 6);

        FOR v_type_row IN
            SELECT DISTINCT movement_type
            FROM tmp_shift_del_nets
            WHERE qty > 0
            ORDER BY movement_type
        LOOP
            v_mov_type := v_type_row.movement_type;
            INSERT INTO public.inventory_movements (
                movement_number, movement_type, from_location_id, to_location_id,
                reference_type, reference_id, created_by, occurred_at, notes
            ) VALUES (
                'MOV-DEL-' || v_mov_type || '-' || v_date_str,
                'STOCKTAKE_ADJUSTMENT',
                NULL,
                v_bar_loc_id,
                'SHIFT_REPORT',
                p_report_id,
                auth.uid(),
                now(),
                'HAPUS: offset ' || v_mov_type
            ) RETURNING id INTO v_mov_id;

            INSERT INTO public.inventory_movement_lines (
                movement_id, item_id, quantity, unit_id, base_quantity, unit_cost_snapshot
            )
            SELECT v_mov_id, n.item_id, n.qty, i.base_unit_id, n.qty, i.default_unit_cost
            FROM tmp_shift_del_nets n
            JOIN public.items i ON i.id = n.item_id
            WHERE n.movement_type = v_mov_type AND n.qty > 0;

            v_reversed_count := v_reversed_count + 1;
        END LOOP;
    END IF;

    -- 9. Catat di audit log penghapusan (immutable)
    INSERT INTO public.shift_report_deletions (
        shift_report_id, report_date, shift_id, incharge_id,
        previous_status, deleted_by, reason, report_snapshot
    ) VALUES (
        p_report_id, v_report.report_date, v_report.shift_id, v_report.incharge_id,
        v_report.status, auth.uid(), v_reason, v_snapshot
    ) RETURNING id INTO v_deletion_id;

    -- 10. Hapus alokasi transfer, omzet, baris detail, dan header laporan
    PERFORM set_config('app.invoking_rpc', 'delete_shift_report', true);

    DELETE FROM public.shift_transfer_allocations WHERE shift_report_id = p_report_id;
    DELETE FROM public.shift_revenues WHERE shift_report_id = p_report_id;
    DELETE FROM public.shift_report_lines WHERE shift_report_id = p_report_id;
    DELETE FROM public.shift_reports WHERE id = p_report_id;

    PERFORM set_config('app.invoking_rpc', '', true);

    RETURN jsonb_build_object(
        'success', true,
        'report_id', p_report_id,
        'previous_status', v_report.status,
        'deletion_id', v_deletion_id,
        'reversed_movements', v_reversed_count,
        'revenue_removed', v_revenue_amount IS NOT NULL
    );
END;
$fn$;

REVOKE ALL ON FUNCTION public.delete_shift_report(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_shift_report(UUID, TEXT) TO authenticated;
