-- 5-minute rows of 2026-08-11 at 12:00 per fuel, with ROLLUPADDISSUBTOTAL's grand total (fuel blank, all true).
-- fct_summary's columns are filtered, so [Generation MWh] reads the 5-minute rows; [Generation share] divides by
-- every unit the outer filters keep (ALLSELECTED(dim_duid)). A row whose measures are all blank is dropped.
WITH f AS (SELECT u.FuelSourceDescriptor AS fuel, f.mw
           FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
           WHERE f.date = DATE '2026-08-11' AND f.time = 1200 AND u.Region = 'SA1'),
     tot AS (SELECT sum(greatest(mw, 0))::DOUBLE / 12 AS mwh FROM f),
     g AS (SELECT fuel, false AS all_, sum(greatest(mw, 0)) AS gen, sum(least(mw, 0)) AS chg FROM f GROUP BY fuel
           UNION ALL
           SELECT NULL, true, sum(greatest(mw, 0)), sum(least(mw, 0)) FROM f HAVING count(*) > 0)
SELECT g.fuel, g.gen::DECIMAL(19, 4) AS mw, g.chg::DECIMAL(19, 4) AS charging,
       CASE WHEN tot.mwh IS NULL OR tot.mwh = 0 THEN NULL ELSE 100 * (g.gen::DOUBLE / 12) / tot.mwh END AS share,
       g.all_ AS "all"
FROM g, tot
