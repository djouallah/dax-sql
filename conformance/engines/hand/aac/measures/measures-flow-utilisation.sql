WITH g AS (SELECT interconnector, time, sum(mw) AS flow, sum(export_limit) AS ex, sum(import_limit) AS im
           FROM fct_interconnector WHERE date = DATE '2026-08-05' GROUP BY interconnector, time),
l AS (SELECT *, CASE WHEN coalesce(flow, 0) >= 0 THEN ex ELSE -im END AS lim FROM g)
SELECT interconnector, time,
  CASE WHEN coalesce(lim, 0) > 0 THEN 100 * abs(CAST(flow AS DOUBLE)) / lim ELSE 0 END
FROM l WHERE flow IS NOT NULL
