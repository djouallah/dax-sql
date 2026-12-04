WITH f AS (
  SELECT c.Customer, s.Amount, s.CustomerKey
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
), g AS (
  SELECT Customer, GROUPING(Customer) = 1 AS is_total, SUM(Amount) AS sales, COUNT(DISTINCT CustomerKey) AS customers
  FROM f GROUP BY ROLLUP (Customer)
)
SELECT Customer, is_total, sales, customers FROM g
WHERE sales IS NOT NULL OR customers > 0
ORDER BY is_total DESC, sales DESC NULLS LAST, Customer NULLS FIRST
LIMIT 502
