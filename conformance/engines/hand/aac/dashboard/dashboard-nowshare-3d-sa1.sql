-- fct_summary's columns are filtered, so [Generation MWh] reads the 5-minute rows (output / 12) of 2026-08-11 at
-- 12:00. [Renewable share] = DIVIDE(100 * renewable units' output (blank as 0), non-storage units' output).
WITH f AS (SELECT greatest(f.mw, 0) AS mw, u.Renewable, u.Storage
           FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
           WHERE f.date = DATE '2026-08-11' AND f.time = 1200 AND u.Region = 'SA1'),
     s AS (SELECT sum(mw) FILTER (WHERE Renewable)::DOUBLE / 12 AS ren,
                  sum(mw) FILTER (WHERE NOT Storage)::DOUBLE / 12 AS gen FROM f)
SELECT CASE WHEN gen IS NULL OR gen = 0 THEN NULL ELSE 100 * coalesce(ren, 0) / gen END AS share FROM s
