-- ==============================================================================
-- Rahardjo Coffee — Fase 4: Daily Report Shift (Aturan Open Awal Bulan & Serah Terima)
-- Migration: 20261127000005_daily_report_shift_phase4.sql
--
-- Keputusan 27 Nov 2026:
--   1. Stok Awal (opening_qty) hanya boleh diisi manual pada awal bulan
--      (tanggal 1, SHIFT_1) saat laporan berstatus DRAFT.
--   2. Setelah awal bulan (tanggal 2..akhir bulan, atau SHIFT_2 pada tanggal 1),
--      Stok Awal dikunci otomatis oleh database:
--      - Untuk SHIFT_2: otomatis mengambil closing_qty dari SHIFT_1 pada tanggal
--        yang sama (jika sudah SUBMITTED/LOCKED) sebagai serah terima shift.
--      - Untuk SHIFT_1 (tanggal > 1): otomatis mengambil closing_qty dari laporan
--        shift SUBMITTED/LOCKED terakhir sebelumnya.
--      - Fallback jika belum ada laporan sebelumnya: saldo bar saat ini dikurangi
--        transfer hari ini yang belum diklaim (logika sebelumnya).
--   3. Admin tetap dapat mengoreksi Stok Awal (termasuk Shift 2) melalui RPC
--      correct_shift_report() yang mencatat jejak audit lengkap di
--      shift_report_corrections (aktor, timestamp, alasan, before/after).
--   4. Laporan SUBMITTED/LOCKED tetap tidak dapat diubah diam-diam.
--   5. Tidak mengubah tabel/RLS keuangan; omzet tetap ADMIN only.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.shift_auto_opening(p_report_id UUID, p_item_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_report_date DATE;
    v_shift_code TEXT;
    v_bar_loc_id UUID;
    v_latest DATE;
    v_prev_closing NUMERIC;
    v_stock NUMERIC;
    v_transfers NUMERIC;
    v_claimed NUMERIC;
BEGIN
    SELECT r.report_date, s.code
    INTO v_report_date, v_shift_code
    FROM public.shift_reports r
    JOIN public.shifts s ON s.id = r.shift_id
    WHERE r.id = p_report_id;

    IF v_report_date IS NULL THEN
        RETURN NULL;
    END IF;

    -- Aturan Awal Bulan: tanggal 1 SHIFT_1 boleh diisi manual oleh barista/admin di DRAFT.
    IF EXTRACT(DAY FROM v_report_date) = 1 AND v_shift_code = 'SHIFT_1' THEN
        RETURN NULL;
    END IF;

    -- Serah Terima Shift 2: ambil Close Shift 1 pada tanggal yang sama jika sudah SUBMITTED/LOCKED.
    IF v_shift_code = 'SHIFT_2' THEN
        SELECT l.closing_qty
        INTO v_prev_closing
        FROM public.shift_reports r
        JOIN public.shifts s ON s.id = r.shift_id
        JOIN public.shift_report_lines l ON l.shift_report_id = r.id
        WHERE r.report_date = v_report_date
          AND s.code = 'SHIFT_1'
          AND r.status IN ('SUBMITTED', 'LOCKED')
          AND l.item_id = p_item_id
        LIMIT 1;

        IF v_prev_closing IS NOT NULL THEN
            RETURN GREATEST(0, v_prev_closing);
        END IF;
    END IF;

    -- Setelah awal bulan (tanggal > 1, atau Shift 2 tanpa Shift 1 hari ini):
    -- ambil Close dari laporan shift SUBMITTED/LOCKED paling akhir sebelum (tanggal, shift) ini.
    SELECT l.closing_qty
    INTO v_prev_closing
    FROM public.shift_reports r
    JOIN public.shifts s ON s.id = r.shift_id
    JOIN public.shift_report_lines l ON l.shift_report_id = r.id
    WHERE r.id <> p_report_id
      AND r.status IN ('SUBMITTED', 'LOCKED')
      AND l.item_id = p_item_id
      AND (
          r.report_date < v_report_date
          OR (r.report_date = v_report_date AND s.code < v_shift_code)
      )
    ORDER BY r.report_date DESC, s.code DESC
    LIMIT 1;

    IF v_prev_closing IS NOT NULL THEN
        RETURN GREATEST(0, v_prev_closing);
    END IF;

    -- Pengecualian backfill: laporan lebih tua dari laporan terakhir yang sudah disubmit.
    SELECT max(report_date) INTO v_latest
    FROM public.shift_reports
    WHERE status IN ('SUBMITTED', 'LOCKED') AND id <> p_report_id;
    IF v_report_date < COALESCE(v_latest, v_report_date) THEN
        RETURN NULL;
    END IF;

    -- Fallback: saldo stok bar saat ini dikurangi transfer hari ini yang belum diklaim.
    SELECT id INTO v_bar_loc_id FROM public.storage_locations WHERE code = 'BAR_OPS';
    IF v_bar_loc_id IS NULL THEN
        RETURN NULL;
    END IF;

    SELECT COALESCE(sum(stock_on_hand), 0) INTO v_stock
    FROM public.v_stock_balances
    WHERE item_id = p_item_id AND location_id = v_bar_loc_id;

    SELECT COALESCE(sum(ml.base_quantity), 0) INTO v_transfers
    FROM public.inventory_movements m
    JOIN public.inventory_movement_lines ml ON ml.movement_id = m.id
    WHERE m.movement_type = 'INTERNAL_TRANSFER'
      AND m.to_location_id = v_bar_loc_id
      AND ml.item_id = p_item_id
      AND (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date = v_report_date;

    SELECT COALESCE(sum(a.allocated_quantity), 0) INTO v_claimed
    FROM public.shift_transfer_allocations a
    JOIN public.inventory_movements m ON m.id = a.movement_id
    WHERE a.item_id = p_item_id
      AND a.shift_report_id <> p_report_id
      AND m.movement_type = 'INTERNAL_TRANSFER'
      AND m.to_location_id = v_bar_loc_id
      AND (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date = v_report_date;

    RETURN GREATEST(0, v_stock - GREATEST(0, v_transfers - v_claimed));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.shift_auto_opening(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_auto_opening(UUID, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_shift_line_auto_opening()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_status TEXT;
    v_opening NUMERIC;
BEGIN
    IF CURRENT_USER IN ('postgres', 'supabase_admin')
       AND current_setting('app.restoring_backup', true) = 'on' THEN
        RETURN NEW;
    END IF;

    SELECT status INTO v_status FROM public.shift_reports WHERE id = NEW.shift_report_id;
    IF v_status IS DISTINCT FROM 'DRAFT' THEN
        RETURN NEW;
    END IF;

    v_opening := public.shift_auto_opening(NEW.shift_report_id, NEW.item_id);
    IF v_opening IS NOT NULL THEN
        NEW.opening_qty := v_opening;
    END IF;

    NEW.closing_qty := NEW.opening_qty + NEW.incoming_1_qty + NEW.incoming_2_qty
        - NEW.sold_qty - NEW.calibration_qty - NEW.waste_qty;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_shift_line_auto_opening() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.refresh_shift_draft_openings(p_report_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incharge UUID;
    v_status TEXT;
    v_report_date DATE;
    v_shift_code TEXT;
    v_role TEXT;
    v_active BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;

    SELECT role, is_active INTO v_role, v_active FROM public.profiles WHERE id = auth.uid();

    SELECT r.incharge_id, r.status, r.report_date, s.code
    INTO v_incharge, v_status, v_report_date, v_shift_code
    FROM public.shift_reports r
    JOIN public.shifts s ON s.id = r.shift_id
    WHERE r.id = p_report_id
    FOR UPDATE OF r;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan shift tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;

    IF v_active IS DISTINCT FROM true
       OR (v_incharge <> auth.uid() AND v_role IS DISTINCT FROM 'ADMIN') THEN
        RAISE EXCEPTION 'Akses ditolak: hanya penanggung jawab atau ADMIN yang boleh menyegarkan stok awal.' USING ERRCODE = '42501';
    END IF;

    IF v_status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Stok awal hanya dapat disegarkan pada laporan DRAFT.' USING ERRCODE = '42501';
    END IF;

    -- Pada awal bulan (tanggal 1 SHIFT_1), Stok Awal diisi manual sehingga tidak ditimpa ulang.
    IF EXTRACT(DAY FROM v_report_date) = 1 AND v_shift_code = 'SHIFT_1' THEN
        RETURN;
    END IF;

    UPDATE public.shift_report_lines SET opening_qty = opening_qty WHERE shift_report_id = p_report_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.refresh_shift_draft_openings(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_shift_draft_openings(UUID) TO authenticated;
