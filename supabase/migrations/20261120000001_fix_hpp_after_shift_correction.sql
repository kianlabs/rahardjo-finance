-- ==============================================================================
-- Perbaikan HPP setelah koreksi laporan shift.
-- correct_shift_report menyeimbangkan movement lama dengan offset bertipe
-- STOCKTAKE_ADJUSTMENT (catatan 'KOREKSI: offset ...') lalu membuat movement konsumsi
-- baru. get_hpp_month hanya menjumlah tipe konsumsi sehingga konsumsi shift yang
-- dikoreksi terhitung dua kali. Fungsi ini sekarang mengurangi offset tersebut.
-- Hanya isi CTE consumed yang berubah; signature dan hak akses tetap.
-- ==============================================================================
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
        -- Konsumsi bersih: movement konsumsi (asli dan hasil koreksi) dikurangi offset koreksi.
        -- Movement koreksi memakai now() saat koreksi, jadi bulannya mengikuti movement asli
        -- dari laporan yang sama agar HPP bulan lama tidak bergeser ke bulan koreksi.
        SELECT mv.item_id, SUM(mv.sign * mv.base_quantity) AS qty
        FROM (
            SELECT l.item_id,
                   l.base_quantity,
                   CASE WHEN m.movement_type = 'STOCKTAKE_ADJUSTMENT' THEN -1 ELSE 1 END AS sign,
                   COALESCE(
                       CASE WHEN m.notes LIKE 'KOREKSI:%' THEN (
                           SELECT MIN((o.occurred_at AT TIME ZONE 'Asia/Jakarta')::date)
                           FROM public.inventory_movements o
                           WHERE o.reference_type = 'SHIFT_REPORT'
                             AND o.reference_id = m.reference_id
                             AND COALESCE(o.notes, '') NOT LIKE 'KOREKSI:%'
                       ) END,
                       (m.occurred_at AT TIME ZONE 'Asia/Jakarta')::date
                   ) AS effective_date
            FROM public.inventory_movement_lines l
            JOIN public.inventory_movements m ON m.id = l.movement_id
            WHERE m.movement_type IN ('SOLD_CONSUMPTION', 'CALIBRATION', 'WASTE', 'EXPIRED')
               OR (m.movement_type = 'STOCKTAKE_ADJUSTMENT' AND m.notes LIKE 'KOREKSI: offset %')
        ) mv
        WHERE mv.effective_date >= v_start
          AND mv.effective_date < v_end
        GROUP BY mv.item_id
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
