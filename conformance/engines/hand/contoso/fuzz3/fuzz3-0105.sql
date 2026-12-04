-- Per (price, color) of Product (blank row too) x quarter (blank row too):
-- m0: the dates end up 2023-12-16..2024-01-11 (each date filter replaces the quarter's and the one
--     before), so the year-to-date sales at 2024-01-11 of the price and color;
-- m1: the largest sale amount; m2: categories (blank row too) whose All Sales (ALL(Sales)) > 1000.
WITH pc AS (SELECT DISTINCT Price, Color FROM Product UNION ALL SELECT NULL, NULL),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
x AS (SELECT p.Price, p.Color, d.Quarter, s.OrderDate, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s.OrderDate),
ld AS (SELECT max("Date") AS d FROM "Date" WHERE "Date" BETWEEN DATE '2023-12-16' AND DATE '2024-01-11'),
m2 AS (SELECT CASE WHEN (SELECT sum(Amount) FROM Sales) > 1000 THEN (SELECT count(*) + 1 FROM Category) END AS v),
r AS (SELECT pc.Price, q.Quarter, pc.Color,
  (SELECT sum(Amount) FROM x, ld WHERE x.Price IS NOT DISTINCT FROM pc.Price AND x.Color IS NOT DISTINCT FROM pc.Color
     AND x.OrderDate BETWEEN make_date(year(ld.d), 1, 1) AND ld.d) AS m0,
  (SELECT max(Amount) FROM x WHERE x.Price IS NOT DISTINCT FROM pc.Price AND x.Color IS NOT DISTINCT FROM pc.Color
     AND x.Quarter IS NOT DISTINCT FROM q.Quarter) AS m1,
  abs(m2.v) AS m2
  FROM pc, q, m2)
SELECT * FROM r WHERE coalesce(m0, m1, m2) IS NOT NULL
