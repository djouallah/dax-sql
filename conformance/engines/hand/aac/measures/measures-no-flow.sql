-- [No flow] per link and time of 5 Aug: 1 when |flow| < 1 and export - import limits < 5
WITH f AS (SELECT interconnector, time, sum(mw) AS flow, sum(export_limit) AS ex, sum(import_limit) AS im
           FROM fct_interconnector WHERE date = DATE '2026-08-05' GROUP BY ALL)
SELECT interconnector, time, CASE WHEN abs(flow) < 1 AND coalesce(ex, 0) - coalesce(im, 0) < 5 THEN 1 ELSE 0 END
FROM f WHERE flow IS NOT NULL
