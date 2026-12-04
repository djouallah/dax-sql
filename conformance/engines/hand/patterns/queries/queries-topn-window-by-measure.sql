-- 2024 sales and margin % by product: the eleven that sold most (ties at the cut kept).
WITH t AS (
  SELECT p.Product, sum(s.Quantity * s."Net Price") AS amt, sum(s.Quantity * s."Unit Cost") AS cost
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE d.Year = 2024 GROUP BY p.Product)
SELECT Product, amt, CASE WHEN amt <> 0 THEN (amt - cost) / amt END FROM t
WHERE amt >= (SELECT amt FROM t ORDER BY amt DESC LIMIT 1 OFFSET 10)
ORDER BY amt DESC, Product
