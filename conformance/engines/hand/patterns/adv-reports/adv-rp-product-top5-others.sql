-- 2024: products by sales (ties by name); the first five as themselves, the rest as one "Others"
-- bar (order 6): sales summed and products counted.
WITH ps AS (
  SELECT p.Product AS prod, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE d."Year" = 2024 GROUP BY p.Product
), r AS (
  SELECT prod, amt, row_number() OVER (ORDER BY amt DESC, prod) AS rnk FROM ps
)
SELECT CASE WHEN rnk <= 5 THEN prod ELSE 'Others' END AS lbl, CASE WHEN rnk <= 5 THEN rnk ELSE 6 END AS ord,
       SUM(amt), COUNT(*)
FROM r GROUP BY 1, 2 ORDER BY ord, lbl
