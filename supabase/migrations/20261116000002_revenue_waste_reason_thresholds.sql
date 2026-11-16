-- ==============================================================================
-- Rahardjo Coffee — Shift revenue (write-only for BARISTA), waste reason,
-- and per-item monthly warning threshold.
-- Migration: 20261116000002_revenue_waste_reason_thresholds.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Shift revenue
-- Notion: revenue is entered manually per shift by the working Barista, and
-- financial read access stays denied. BARISTA writes through set_shift_revenue()
-- and can only ask whether a value exists; only ADMIN can read the amount.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.shift_revenues (
    shift_report_id UUID PRIMARY KEY REFERENCES public.shift_reports(id) ON DELETE CASCADE,
    amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
    entered_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.shift_revenues ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shift_revenues FROM anon, authenticated;
GRANT SELECT ON public.shift_revenues TO authenticated;

CREATE POLICY "shift_revenues_select_admin" ON public.shift_revenues
    FOR SELECT TO authenticated
    USING (public.get_current_user_role() = 'ADMIN');

CREATE OR REPLACE FUNCTION public.set_shift_revenue(p_report_id UUID, p_amount NUMERIC)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role TEXT;
    v_active BOOLEAN;
    v_report RECORD;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;
    SELECT role, is_active INTO v_role, v_active FROM public.profiles WHERE id = auth.uid();
    IF v_role IS NULL OR v_active IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Akses ditolak: akun tidak aktif atau profil tidak ditemukan.' USING ERRCODE = '42501';
    END IF;
    IF p_amount IS NULL OR p_amount < 0 OR p_amount > 999999999999.99 OR p_amount <> round(p_amount, 2) THEN
        RAISE EXCEPTION 'Omzet tidak valid: harus angka 0 atau lebih, maksimal 2 desimal.' USING ERRCODE = '22023';
    END IF;

    SELECT id, incharge_id, status INTO v_report
    FROM public.shift_reports WHERE id = p_report_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Laporan shift tidak ditemukan.' USING ERRCODE = 'P0002';
    END IF;
    IF v_report.incharge_id <> auth.uid() AND v_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak: hanya barista penanggung jawab shift yang dapat mengisi omzet.' USING ERRCODE = '42501';
    END IF;
    IF v_report.status <> 'DRAFT' THEN
        RAISE EXCEPTION 'Omzet tidak dapat diubah: laporan shift sudah berstatus %.', v_report.status USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.shift_revenues (shift_report_id, amount, entered_by)
    VALUES (p_report_id, p_amount, auth.uid())
    ON CONFLICT (shift_report_id) DO UPDATE
        SET amount = EXCLUDED.amount, entered_by = EXCLUDED.entered_by, updated_at = now();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_shift_revenue(UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_shift_revenue(UUID, NUMERIC) TO authenticated;

-- Lets the incharge Barista see "omzet sudah diisi" without reading the amount.
CREATE OR REPLACE FUNCTION public.shift_revenue_entered(p_report_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role TEXT;
    v_incharge UUID;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Akses ditolak: pengguna belum login.' USING ERRCODE = '42501';
    END IF;
    SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
    SELECT incharge_id INTO v_incharge FROM public.shift_reports WHERE id = p_report_id;
    IF v_incharge IS NULL THEN
        RETURN false;
    END IF;
    IF v_incharge <> auth.uid() AND v_role IS DISTINCT FROM 'ADMIN' THEN
        RAISE EXCEPTION 'Akses ditolak.' USING ERRCODE = '42501';
    END IF;
    RETURN EXISTS (SELECT 1 FROM public.shift_revenues WHERE shift_report_id = p_report_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.shift_revenue_entered(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shift_revenue_entered(UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. Waste reason per line (Notion: "Rusak/Kedaluwarsa (with reason)")
-- NOT VALID: enforced for new and updated rows without failing on existing data.
-- ------------------------------------------------------------------------------
ALTER TABLE public.shift_report_lines
    ADD COLUMN IF NOT EXISTS waste_reason TEXT
    CHECK (waste_reason IS NULL OR char_length(waste_reason) <= 200);

ALTER TABLE public.shift_report_lines
    ADD CONSTRAINT check_waste_reason_required
    CHECK (waste_qty = 0 OR (waste_reason IS NOT NULL AND char_length(btrim(waste_reason)) > 0))
    NOT VALID;

-- ------------------------------------------------------------------------------
-- 3. Per-item monthly warning threshold (Decision Log: custom per item,
-- set by Owner/Finance). Same unit as monthly_usage_limit (item base unit).
-- items has column-level SELECT grants, so the new column must be granted.
-- ------------------------------------------------------------------------------
ALTER TABLE public.items
    ADD COLUMN IF NOT EXISTS monthly_warning_threshold NUMERIC DEFAULT NULL
    CHECK (monthly_warning_threshold IS NULL OR monthly_warning_threshold >= 0);

ALTER TABLE public.items
    ADD CONSTRAINT check_warning_within_limit
    CHECK (
        monthly_warning_threshold IS NULL
        OR monthly_usage_limit IS NULL
        OR monthly_warning_threshold <= monthly_usage_limit
    )
    NOT VALID;

GRANT SELECT (monthly_warning_threshold) ON public.items TO authenticated;
