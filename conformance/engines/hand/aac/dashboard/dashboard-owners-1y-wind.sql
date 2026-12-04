-- No fct_summary column is filtered: [Generation MWh] reads the daily rows and the 5-minute rows after the
-- newest whole day, per owner, plant and fuel. [Generation share]'s denominator is every unit the outer filters
-- keep (ALLSELECTED(dim_duid)). Rows with no positive output are filtered out.
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     du AS (SELECT DUID, Owner, Plant, FuelSourceDescriptor FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
     c AS (SELECT DUID, output_mwh AS v FROM fct_summary_daily WHERE date IN (SELECT date FROM cal)
           UNION ALL
           SELECT DUID, greatest(mw, 0)::DOUBLE / 12 FROM fct_summary
           WHERE date IN (SELECT date FROM cal) AND date > (SELECT max(date) FROM fct_summary_daily)),
     g AS (SELECT du.Owner, du.Plant, du.FuelSourceDescriptor AS fuel, sum(c.v) AS mwh
           FROM c JOIN du ON du.DUID = c.DUID GROUP BY ALL),
     tot AS (SELECT sum(c.v) AS mwh FROM c JOIN du ON du.DUID = c.DUID)
SELECT g.Owner AS owner, g.Plant AS plant, g.fuel, g.mwh,
       CASE WHEN tot.mwh IS NULL OR tot.mwh = 0 THEN NULL ELSE 100 * g.mwh / tot.mwh END AS share
FROM g, tot
WHERE g.mwh > 0
ORDER BY g.mwh DESC, owner NULLS FIRST, plant NULLS FIRST, fuel NULLS FIRST
