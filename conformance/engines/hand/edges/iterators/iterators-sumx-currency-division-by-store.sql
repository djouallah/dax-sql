-- By Store[Store] (Store's blank row: the unknown, "" and NULL store keys). Fixed-decimal (Currency)
-- arithmetic per line, each result a fixed decimal of 4 places: cost / 3, cost x the double
-- discount, quantity x cost / 3, ROUND(cost / 7, 4); summed, next to Total Cost.
WITH s AS (SELECT st.Store, x.* FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey),
k AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
r AS (
  SELECT k.Store,
    SUM(s.Quantity * s."Unit Cost") AS tc,
    SUM(CAST(s."Unit Cost" / 3 AS DECIMAL(18, 4))) AS a,
    SUM(CAST(CAST(s."Unit Cost" AS DOUBLE) * s.Discount AS DECIMAL(18, 4))) AS b,
    SUM(CAST(s.Quantity * s."Unit Cost" / 3 AS DECIMAL(18, 4))) AS c,
    SUM(round(s."Unit Cost" / 7, 4)) AS d
  FROM k LEFT JOIN s ON s.Store IS NOT DISTINCT FROM k.Store
  GROUP BY k.Store)
SELECT * FROM r
WHERE tc IS NOT NULL OR a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL OR d IS NOT NULL
ORDER BY Store COLLATE en_us NULLS FIRST
