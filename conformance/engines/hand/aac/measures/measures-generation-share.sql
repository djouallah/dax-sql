-- [Generation share] per fuel: its [Generation MWh] over all units' in the window 7-13 Aug
WITH last AS (SELECT max(date) AS d FROM fct_summary_daily),
gu AS (SELECT DUID, output_mwh AS v FROM fct_summary_daily
       WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'
       UNION ALL
       SELECT DUID, greatest(coalesce(mw, 0), 0)::DOUBLE / 12 FROM fct_summary
       WHERE date > (SELECT d FROM last) AND date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'),
f AS (SELECT d.FuelSourceDescriptor AS fuel, sum(gu.v) AS v FROM gu JOIN dim_duid d ON d.DUID = gu.DUID GROUP BY ALL),
tot AS (SELECT sum(v) AS t FROM gu)
SELECT fuel, 100 * v / t FROM f, tot WHERE v IS NOT NULL AND t <> 0
