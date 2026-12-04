-- fct_summary[date] is filtered: [Generation MWh] reads the 5-minute rows, output / 12, per owner, plant and fuel.
-- [Generation share]'s denominator is every unit the outer filters keep (ALLSELECTED(dim_duid)).
-- Rows with no positive output are filtered out.
WITH du AS (SELECT DUID, Owner, Plant, FuelSourceDescriptor FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
     c AS (SELECT DUID, greatest(mw, 0) AS v FROM fct_summary
           WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND TRUE),
     g AS (SELECT du.Owner, du.Plant, du.FuelSourceDescriptor AS fuel, sum(c.v)::DOUBLE / 12 AS mwh
           FROM c JOIN du ON du.DUID = c.DUID GROUP BY ALL),
     tot AS (SELECT sum(c.v)::DOUBLE / 12 AS mwh FROM c JOIN du ON du.DUID = c.DUID)
SELECT g.Owner AS owner, g.Plant AS plant, g.fuel, g.mwh,
       CASE WHEN tot.mwh IS NULL OR tot.mwh = 0 THEN NULL ELSE 100 * g.mwh / tot.mwh END AS share
FROM g, tot
WHERE g.mwh > 0
ORDER BY g.mwh DESC, owner NULLS FIRST, plant NULLS FIRST, fuel NULLS FIRST
