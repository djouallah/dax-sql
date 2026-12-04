-- From the start of the last date's year: returns if over 10 orders, else the largest quantity; the
-- products sold over the colors' count less a rank of 1; twice the red sales plus
-- the smallest blue sale.
WITH lastd AS (SELECT max("Date") AS d FROM "Date"),
     ytd AS (SELECT s.* FROM Sales s, lastd WHERE s.OrderDate BETWEEN date_trunc('year', lastd.d) AND lastd.d),
     ytdr AS (SELECT r.* FROM Returns r, lastd WHERE r."Date" BETWEEN date_trunc('year', lastd.d) AND lastd.d)
SELECT
  CASE WHEN (SELECT count(*) FROM ytd) > 10 THEN (SELECT NULLIF(count(*), 0) FROM ytdr) ELSE (SELECT max(Qty) FROM ytd) END AS m0,
  (SELECT count(*) FROM Product p WHERE (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) > 0)
    / (SELECT count(DISTINCT Color) FROM Product) - 1 AS m1,
  2 * coalesce((SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red'), 0)
    + (SELECT min(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Blue') AS m2
