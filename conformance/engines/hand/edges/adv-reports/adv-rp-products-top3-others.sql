-- sales per product (key, name; the blank row with the unknown keys' sales), ranked by sales then
-- key (a blank key below every key); the first 3 labeled by name, the rest "Others": sales and count
WITH pr AS (
  SELECT p.ProductKey, p.Product, SUM(s.Quantity * s."Unit Price") AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  GROUP BY p.ProductKey, p.Product
  HAVING SUM(s.Quantity * s."Unit Price") IS NOT NULL
),
ranked AS (
  SELECT *, row_number() OVER (ORDER BY amt DESC, ProductKey NULLS FIRST) AS rk FROM pr
),
labeled AS (
  SELECT CASE WHEN rk <= 3 THEN rk ELSE 4 END AS ord, CASE WHEN rk <= 3 THEN Product ELSE 'Others' END AS label, amt, rk
  FROM ranked
)
SELECT ord, label, SUM(amt) AS amt, COUNT(rk) AS n
FROM labeled GROUP BY ord, label
ORDER BY ord
