-- Australian customers: 2022 sales, floored to 0 under 2,000 (blank stays blank), ranked ascending
-- among them, a blank comparing as 0.
WITH cs AS (
  SELECT x.CustomerKey, sum(x.Quantity * x."Net Price") AS s FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"
  WHERE d.Year = 2022 GROUP BY ALL),
a AS (
  SELECT c.Customer, c.Country, sum(cs.s) AS s FROM Customer c LEFT JOIN cs ON cs.CustomerKey = c.CustomerKey
  WHERE c.Country = 'Australia' GROUP BY ALL),
f AS (SELECT *, CASE WHEN s IS NOT NULL AND s < 2000 THEN 0 ELSE s END AS fl FROM a)
SELECT f.Customer, f.Country, f.s, f.fl,
  1 + (SELECT count(DISTINCT coalesce(g.fl, 0)) FROM f g WHERE coalesce(g.fl, 0) < coalesce(f.fl, 0)),
  1 + (SELECT count(*) FROM f g WHERE coalesce(g.fl, 0) < coalesce(f.fl, 0))
FROM f ORDER BY f.Customer COLLATE en_us
