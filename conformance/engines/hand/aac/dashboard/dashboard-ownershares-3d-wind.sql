-- fct_summary's date is filtered: [Generation MWh] reads the 5-minute rows. [Generation share] divides
-- by the owners' total over the kept units and rows.
WITH du AS (SELECT DUID, Owner FROM dim_duid WHERE FuelSourceDescriptor = 'Wind'),
     f AS (SELECT DUID, mw FROM fct_summary WHERE date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND TRUE),
     r AS (SELECT du.Owner, grouping(du.Owner) = 1 AS is_all, sum(greatest(f.mw, 0))::DOUBLE / 12 AS mwh
           FROM f JOIN du ON du.DUID = f.DUID GROUP BY GROUPING SETS ((du.Owner), ()))
SELECT Owner, mwh, 100 * mwh / nullif((SELECT mwh FROM r WHERE is_all), 0) AS share
FROM r WHERE NOT is_all AND mwh > 0
