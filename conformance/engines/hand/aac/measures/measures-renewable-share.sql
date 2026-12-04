-- [Renewable share] per region, window 1-13 Aug: renewable units' [Generation MWh] (blank as 0)
-- over non-storage units'
WITH last AS (SELECT max(date) AS d FROM fct_summary_daily),
gu AS (SELECT DUID, output_mwh AS v FROM fct_summary_daily WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13'
       UNION ALL
       SELECT DUID, greatest(coalesce(mw, 0), 0)::DOUBLE / 12 FROM fct_summary
       WHERE date > (SELECT d FROM last) AND date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13')
SELECT d.Region, 100 * coalesce(sum(gu.v) FILTER (WHERE d.Renewable = true), 0)
                 / nullif(sum(gu.v) FILTER (WHERE d.Storage = false), 0) AS v
FROM gu JOIN dim_duid d ON d.DUID = gu.DUID GROUP BY ALL HAVING v IS NOT NULL
