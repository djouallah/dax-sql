-- each year of Date (and the blank row Date has as the one side of Sales' and Returns' relationships):
-- its first date with sales, its last date with returns, and their values
WITH y AS (SELECT DISTINCT "Year" AS yr FROM "Date" UNION ALL SELECT NULL),
s AS (SELECT d."Year" AS yr, d."Date" AS dt, sum(s.Amount) AS amt FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY ALL HAVING sum(s.Amount) IS NOT NULL),
r AS (SELECT d."Year" AS yr, d."Date" AS dt, sum(r.ReturnQty) AS q FROM Returns r JOIN "Date" d ON d."Date" = r."Date" GROUP BY ALL HAVING sum(r.ReturnQty) IS NOT NULL)
SELECT y.yr,
  (SELECT min(dt) FROM s WHERE s.yr = y.yr),
  (SELECT max(dt) FROM r WHERE r.yr = y.yr),
  (SELECT arg_min(amt, dt) FROM s WHERE s.yr = y.yr),
  (SELECT arg_max(q, dt) FROM r WHERE r.yr = y.yr)
FROM y ORDER BY y.yr NULLS FIRST
