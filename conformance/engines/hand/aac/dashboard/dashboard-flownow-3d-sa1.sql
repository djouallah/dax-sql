-- Per fct_summary time of 2026-08-11, over units with dim_duid[Storage] = FALSE: dim_duid[Region] = "SA1" keeps that region's units.
-- [Generation MW] = SUMX(fct_summary, MAX(mw, 0)); fct_summary[date] is filtered, so [Reads 5 minutes]
-- holds and [Renewable share] = DIVIDE(100 * renewable output (blank as 0), output), the /12 of
-- [Generation MWh] on both sides; blank on a blank or zero denominator.
WITH f AS (
  SELECT f.time, greatest(f.mw, 0) AS mw, u.Renewable
  FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
  WHERE f.date = DATE '2026-08-11' AND u.Storage = false AND u.Region = 'SA1'),
g AS (
  SELECT time, sum(mw) AS gen, sum(mw) FILTER (WHERE Renewable) AS ren FROM f GROUP BY time)
SELECT time, gen,
       CASE WHEN gen IS NULL OR gen = 0 THEN NULL
            ELSE 100 * (CAST(coalesce(ren, 0) AS DOUBLE) / 12) / (CAST(gen AS DOUBLE) / 12) END
FROM g
WHERE gen IS NOT NULL
