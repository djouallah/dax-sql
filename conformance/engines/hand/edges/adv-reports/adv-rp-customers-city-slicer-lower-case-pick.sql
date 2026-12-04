-- customers whose city is Paris or Nice (matched case-insensitively), their sales and lines, a total
WITH f AS (
  SELECT c.Customer, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
  WHERE lower(c.City) IN ('paris', 'nice')
)
SELECT Customer, grouping(Customer) = 1 AS t0, SUM(amt) AS amount, COUNT(*) AS lines
FROM f GROUP BY ROLLUP (Customer)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Customer IS NOT NULL, lower(Customer)
