-- Year > Quarter with subtotals: sales by order date, by delivery date (twice), ordered and delivered in the
-- period, delivered up to the period's end.
WITH per AS (
  SELECT Year, Quarter, grouping(Year) = 1 AS t0, grouping(Quarter) = 1 AS t1, min("Date") AS mind, max("Date") AS maxd
  FROM "Date" GROUP BY ROLLUP (Year, Quarter)),
s AS (SELECT "Order Date" AS od, "Delivery Date" AS dd, Quantity * "Net Price" AS amt FROM Sales),
g AS (SELECT per.*,
  (SELECT sum(amt) FROM s WHERE od BETWEEN mind AND maxd) AS a,
  (SELECT sum(amt) FROM s WHERE dd BETWEEN mind AND maxd) AS b,
  (SELECT sum(amt) FROM s WHERE od BETWEEN mind AND maxd AND dd BETWEEN mind AND maxd) AS c,
  (SELECT sum(amt) FROM s WHERE dd <= maxd) AS e
  FROM per)
SELECT Year, Quarter, t0, t1, a, b, b, c, e FROM g
WHERE a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL OR e IS NOT NULL
ORDER BY t0 DESC, Year, t1 DESC, Quarter
