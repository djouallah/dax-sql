-- fct_summary's date is filtered: 5-minute rows. The subtotal per interval is "all".
WITH du AS (SELECT * FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
     f AS (SELECT * FROM fct_summary WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND TRUE),
     r AS (SELECT f.date, f.time, du.FuelSourceDescriptor AS g, grouping(du.FuelSourceDescriptor) = 1 AS is_all,
                  sum(greatest(f.mw, 0)) AS o, sum(least(f.mw, 0)) AS ch
           FROM f JOIN du ON du.DUID = f.DUID
           GROUP BY GROUPING SETS ((f.date, f.time, du.FuelSourceDescriptor), (f.date, f.time))),
     s AS (SELECT *, 100 * (o::DOUBLE / 12) / nullif(max(CASE WHEN is_all THEN o END) OVER (PARTITION BY date, time)::DOUBLE / 12, 0) AS share FROM r)
SELECT date, time, g, o, ch, share, is_all FROM s
WHERE o IS NOT NULL OR ch IS NOT NULL OR share IS NOT NULL
ORDER BY date, time, g NULLS FIRST, is_all
