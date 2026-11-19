-- ==============================================================================
-- Stok awal (opening_qty) laporan shift dihitung otomatis oleh database.
--
-- Masalah: draft laporan dibuat dengan opening_qty = 0 sehingga barista harus mengetik
-- stok awal lewat kolom "Masuk", padahal aturan bisnis menyatakan stok awal otomatis.
--
-- Aturan (disetujui pemilik produk), untuk baris laporan R (tanggal D) dan item I:
--   opening = GREATEST(0, stok_bar_sekarang(I) - transfer_belum_diklaim(I, D))
--   - stok_bar_sekarang  = stock_on_hand v_stock_balances di BAR_OPS (0 jika tidak ada baris).
--   - transfer_belum_diklaim = total INTERNAL_TRANSFER ke BAR_OPS pada tanggal WIB D
--     dikurangi seluruh shift_transfer_allocations atas movement tersebut, kecuali
--     alokasi milik R sendiri (supaya hitung ulang tetap stabil). Tidak pernah negatif.
--   Transfer yang belum diklaim adalah "Masuk 1/2" shift ini, jadi tidak boleh masuk
--   ke stok awal. Akibatnya Shift 2 dibuka dengan penutupan Shift 1, Shift 1 dengan
--   penutupan terakhir kemarin, dan hari pertama dengan saldo stock opname.
--
-- Pengecualian backfill: aturan otomatis hanya berlaku jika
--   R.report_date >= COALESCE(MAX(report_date) laporan SUBMITTED/LOCKED lain, R.report_date).
-- Laporan yang lebih tua dari laporan terakhir yang sudah disubmit (input mundur) tetap
-- memakai opening_qty yang diisi manual karena saldo bar saat ini bukan stok awal historisnya.
--
-- Perubahan:
--   1. shift_auto_opening(report, item): hitung opening, NULL bila pengecualian backfill.
--   2. Trigger BEFORE INSERT OR UPDATE pada shift_report_lines (hanya induk DRAFT):
--      menimpa opening_qty dan menghitung ulang closing_qty. Nama trigger sengaja
--      berurutan setelah trg_shift_lines_immutable. Koreksi ADMIN (induk SUBMITTED)
--      tidak tersentuh sehingga correct_shift_report tetap memakai opening kiriman admin.
--   3. refresh_shift_draft_openings(report): hitung ulang draft setelah stok bar berubah.
--   4. restore_backup (isi tidak disalin) diganti nama menjadi restore_backup_impl dan
--      dibungkus fungsi restore_backup baru yang memberi flag app.restoring_backup agar
--      snapshot DRAFT dipulihkan apa adanya; trigger hanya menghormatinya untuk
--      CURRENT_USER postgres/supabase_admin. Nama dan hak akses publik tidak berubah.
-- submit_shift_report dan correct_shift_report TIDAK diubah. Tidak mengubah data lama.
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
    v_bar_loc_id UUID;
    v_latest DATE;
    v_stock NUMERIC;
    v_transfers NUMERIC;
    v_claimed NUMERIC;
BEGIN
    SELECT report_date INTO v_report_date FROM public.shift_reports WHERE id = p_report_id;
    IF v_report_date IS NULL THEN
        RETURN NULL;
    END IF;
    -- Pengecualian backfill: laporan lebih tua dari laporan terakhir yang sudah disubmit.
    SELECT max(report_date) INTO v_latest
    FROM public.shift_reports
    WHERE status IN ('SUBMITTED', 'LOCKED') AND id <> p_report_id;
    IF v_report_date < COALESCE(v_latest, v_report_date) THEN
        RETURN NULL;
    END IF;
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
-- Dipanggil dari trigger (security invoker) sehingga authenticated perlu EXECUTE.
-- Fungsi ini hanya membaca saldo bar yang memang sudah terbaca oleh barista.
REVOKE EXECUTE ON FUNCTION public.shift_auto_opening(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_auto_opening(UUID, UUID) TO authenticated;
-- Trigger security invoker: CURRENT_USER asli dipakai untuk mengenali restore_backup
-- (pemilik fungsi) sehingga GUC tidak bisa dipalsukan oleh klien.
CREATE OR REPLACE FUNCTION public.set_shift_line_auto_opening()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_status TEXT;
    v_opening NUMERIC;
BEGIN
    -- restore_backup memulihkan snapshot apa adanya (urutan tabel membuat saldo bar belum utuh).
    IF CURRENT_USER IN ('postgres', 'supabase_admin')
       AND current_setting('app.restoring_backup', true) = 'on' THEN
        RETURN NEW;
    END IF;
    SELECT status INTO v_status FROM public.shift_reports WHERE id = NEW.shift_report_id;
    IF v_status IS DISTINCT FROM 'DRAFT' THEN
        RETURN NEW;
    END IF;
    v_opening := public.shift_auto_opening(NEW.shift_report_id, NEW.item_id);
    IF v_opening IS NULL THEN
        RETURN NEW;
    END IF;
    NEW.opening_qty := v_opening;
    NEW.closing_qty := NEW.opening_qty + NEW.incoming_1_qty + NEW.incoming_2_qty
        - NEW.sold_qty - NEW.calibration_qty - NEW.waste_qty;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_shift_line_auto_opening() FROM PUBLIC, anon, authenticated;
-- Dipicu setelah trg_shift_lines_immutable (urutan alfabet nama trigger BEFORE).
DROP TRIGGER IF EXISTS trg_shift_lines_set_opening ON public.shift_report_lines;
CREATE TRIGGER trg_shift_lines_set_opening
BEFORE INSERT OR UPDATE ON public.shift_report_lines
FOR EACH ROW EXECUTE FUNCTION public.set_shift_line_auto_opening();
-- restore_backup tidak disalin. Fungsi asli diganti nama menjadi restore_backup_impl lalu
-- dibungkus fungsi baru bernama restore_backup yang memberi flag transaksi-lokal agar trigger
-- melewati baris saat snapshot dipulihkan. (ALTER FUNCTION ... SET GUC kustom ditolak untuk
-- role postgres non-superuser di Supabase, jadi flag diberikan lewat set_config di pembungkus.)
DO $$
BEGIN
    IF to_regprocedure('public.restore_backup_impl(jsonb)') IS NULL THEN
        ALTER FUNCTION public.restore_backup(JSONB) RENAME TO restore_backup_impl;
        REVOKE EXECUTE ON FUNCTION public.restore_backup_impl(JSONB) FROM PUBLIC, anon, authenticated;
    END IF;
END $$;
CREATE OR REPLACE FUNCTION public.restore_backup(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_result JSONB;
BEGIN
    PERFORM set_config('app.restoring_backup', 'on', true);
    v_result := public.restore_backup_impl(p_payload);
    PERFORM set_config('app.restoring_backup', '', true);
    RETURN v_result;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.restore_backup(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.restore_backup(JSONB) TO authenticated;
CREATE OR REPLACE FUNCTION public.refresh_shift_draft_openings(p_report_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_incharge UUID;
    v_status TEXT;
    v_role TEXT;
    v_active BOOLEAN;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;
    SELECT role, is_active INTO v_role, v_active FROM public.profiles WHERE id = auth.uid();
    SELECT incharge_id, status INTO v_incharge, v_status
    FROM public.shift_reports WHERE id = p_report_id FOR UPDATE;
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
    -- UPDATE tanpa perubahan nilai tetap memicu trigger BEFORE sehingga opening dihitung ulang.
    UPDATE public.shift_report_lines SET opening_qty = opening_qty WHERE shift_report_id = p_report_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.refresh_shift_draft_openings(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.refresh_shift_draft_openings(UUID) TO authenticated;
