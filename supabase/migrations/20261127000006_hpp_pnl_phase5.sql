-- ==============================================================================
-- Rahardjo Coffee — Fase 5: HPP Otomatis dan Laba Rugi
-- Migration: 20261127000006_hpp_pnl_phase5.sql
--
-- Keputusan 27 Nov 2026 (BR-003, BR-004, BR-005, BR-013, BR-014/015, BR-022, BR-023):
--   1. Pendapatan Kotor di Laba Rugi mengambil Nett Income dari monthly_revenues
--      (Fase 1), bukan input manual. Fallback ke shift_revenues hanya bila
--      monthly_revenues untuk bulan tersebut belum tercatat.
--   2. HPP aktual = konsumsi bersih x Weighted Average Cost (BR-003).
--      Konsumsi bersih mempertahankan logika offset koreksi (20261120000001) dan
--      offset penghapusan shift (20261127000001) agar koreksi/penghapusan shift
--      tidak terhitung 2x, tidak menghasilkan HPP hantu, dan tidak menggeser
--      bulan HPP lama.
--      WAC menggabungkan penerimaan barang POSTED (received_date < v_end) dan
--      realisasi belanja bulanan Fase 2 (period_month < v_end, actual_qty > 0),
--      sehingga perubahan harga pada bulan berikutnya TIDAK mengubah histori
--      HPP bulan sebelumnya (snapshot harga per bulan).
--   3. Skenario 40% HPP hanya pembanding/target, bukan HPP aktual.
--   4. BR-022: Insentif dan Pajak dihitung otomatis dari tarif global
--      (application_settings, BR-023), ditolak sebagai kategori pengeluaran.
--   5. Default kategori Pengeluaran Tidak Langsung dari Okt 2025:
--      Listrik/Air, Wifi, Iuran, Gaji, Sewa (customizable oleh ADMIN).
--   6. Akses ketat ADMIN only; BARISTA ditolak oleh RLS & SECURITY DEFINER.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. BR-022: Tolak kategori pengeluaran bernama Insentif atau Pajak di level DB
-- ------------------------------------------------------------------------------
ALTER TABLE public.expense_categories
    DROP CONSTRAINT IF EXISTS chk_expense_categories_not_auto_computed;

ALTER TABLE public.expense_categories
    ADD CONSTRAINT chk_expense_categories_not_auto_computed
    CHECK (name !~* '(insentif|pajak)');

-- ------------------------------------------------------------------------------
-- 2. Default kategori Pengeluaran Tidak Langsung (Okt 2025), customizable ADMIN
-- ------------------------------------------------------------------------------
INSERT INTO public.expense_categories (name)
VALUES
    ('Listrik/Air'),
    ('Wifi'),
    ('Iuran'),
    ('Gaji'),
    ('Sewa')
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 3. Pastikan tarif global default tersedia (BR-023: 5% insentif, 10% pajak)
-- ------------------------------------------------------------------------------
INSERT INTO public.application_settings (key, numeric_value)
VALUES ('incentive_rate', 0.05), ('tax_rate', 0.10)
ON CONFLICT (key) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. Perbarui get_hpp_month(p_month DATE):
--    - Pendapatan Kotor dari monthly_revenues.nett_income (Fase 1), fallback shift_revenues
--    - Konsumsi bersih tetap mengurangi offset koreksi (20261120000001) dan
--      offset penghapusan shift (20261127000001)
--    - WAC menggabungkan goods_receipt_lines POSTED + monthly_purchases (< v_end)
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

    -- Pendapatan Kotor dari Nett Income Revenue Fase 1 (monthly_revenues).
    -- Fallback ke shift_revenues bila bulan belum memiliki catatan di monthly_revenues.
    SELECT mr.nett_income INTO v_revenue
    FROM public.monthly_revenues mr
    WHERE mr.period_month = v_start;

    IF v_revenue IS NULL THEN
        SELECT COALESCE(SUM(sr.amount), 0) INTO v_revenue
        FROM public.shift_revenues sr
        JOIN public.shift_reports r ON r.id = sr.shift_report_id
        WHERE r.report_date >= v_start AND r.report_date < v_end;
    END IF;

    RETURN QUERY
    WITH consumed AS (
        -- Konsumsi bersih: movement konsumsi (asli dan hasil koreksi) dikurangi offset
        -- koreksi ('KOREKSI: offset %') dan offset penghapusan shift ('HAPUS: offset %').
        -- Movement koreksi/penghapusan memakai now(), jadi bulannya mengikuti movement asli
        -- dari laporan yang sama agar HPP bulan lama tidak bergeser ke bulan koreksi/hapus.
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
    cost_entries AS (
        -- Penerimaan barang POSTED sampai akhir bulan target (< v_end)
        SELECT
            gl.item_id,
            gl.base_quantity AS qty,
            gl.unit_cost_base * gl.base_quantity AS total_cost
        FROM public.goods_receipt_lines gl
        JOIN public.goods_receipts gr ON gr.id = gl.receipt_id
        WHERE gr.status = 'POSTED'
          AND gr.received_date < v_end

        UNION ALL

        -- Realisasi belanja bulanan Fase 2 sampai bulan target (< v_end)
        -- Perubahan harga di bulan berikutnya (>= v_end) tidak mengubah histori bulan ini.
        SELECT
            mp.item_id,
            mp.actual_qty AS qty,
            CASE
                WHEN mp.cost > 0 THEN mp.cost
                ELSE mp.actual_qty * mp.unit_price
            END AS total_cost
        FROM public.monthly_purchases mp
        WHERE mp.period_month < v_end
          AND mp.actual_qty > 0
          AND (mp.cost > 0 OR mp.unit_price IS NOT NULL)
    ),
    costs AS (
        SELECT
            ce.item_id,
            SUM(ce.total_cost) / NULLIF(SUM(ce.qty), 0) AS wac
        FROM cost_entries ce
        GROUP BY ce.item_id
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
