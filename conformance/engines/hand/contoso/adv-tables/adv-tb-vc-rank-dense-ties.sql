WITH a AS (SELECT c.Customer AS cust, grouping(c.Customer) = 1 AS t, sum(s.Amount) AS amt
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY ROLLUP (c.Customer)),
b AS (SELECT cust, t, floor(amt / 1000) * 1000 AS b FROM a WHERE amt IS NOT NULL)
SELECT dense_rank() OVER (PARTITION BY t ORDER BY b DESC), cust, t, b, false FROM b ORDER BY t, cust NULLS FIRST
