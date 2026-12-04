-- fct_summary[date] is filtered: [Generation MWh] reads the 5-minute rows, SUMX(MAX(mw, 0)) / 12.
-- [Renewable share] = 100 * renewable MWh (0 when blank) / non-storage MWh; DIVIDE blank on 0 or blank.
-- dim_duid[Storage] = FALSE also keeps a blank dim_duid row (blank = FALSE): unmatched keys count.
WITH f AS (SELECT s.date, s.time, greatest(s.mw, 0)::DOUBLE / 12 AS v, u.Region, u.Renewable, u.Storage
           FROM fct_summary s LEFT JOIN dim_duid u ON u.DUID = s.DUID
           WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND s.DUID IN ('HPR1', 'BALDHWF1')),
     g AS (SELECT date, time, sum(v) FILTER (WHERE Renewable) AS ren, sum(v) FILTER (WHERE coalesce(Storage, false) = false) AS den FROM f GROUP BY date, time)
SELECT date, time, 100 * coalesce(ren, 0) / nullif(den, 0) AS share FROM g
WHERE nullif(den, 0) IS NOT NULL
ORDER BY date, time
