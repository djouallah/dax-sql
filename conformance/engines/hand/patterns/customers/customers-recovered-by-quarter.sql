-- By quarter: customers whose first order in the quarter comes more than 90 days after their last
-- order before it, and customers whose first order ever is before the quarter.
WITH q AS (SELECT "Year" AS y, Quarter AS q, min("Date") AS mind FROM "Date" GROUP BY ALL),
sq AS (
  SELECT d."Year" AS y, d.Quarter AS q, s.CustomerKey, min(s."Order Date") AS firstin
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
f AS (SELECT CustomerKey, min("Order Date") AS firstever FROM Sales GROUP BY ALL),
m AS (
  SELECT q.y, q.q,
    count(*) FILTER (WHERE date_diff('day',
        (SELECT max(s."Order Date") FROM Sales s WHERE s.CustomerKey = sq.CustomerKey AND s."Order Date" < q.mind),
        sq.firstin) > 90) AS rec,
    count(*) FILTER (WHERE f.firstever < q.mind) AS ret
  FROM q JOIN sq ON sq.y = q.y AND sq.q = q.q JOIN f ON f.CustomerKey = sq.CustomerKey
  GROUP BY ALL)
SELECT y, q, nullif(rec, 0), nullif(ret, 0) FROM m
WHERE rec > 0 OR ret > 0
ORDER BY y, q
