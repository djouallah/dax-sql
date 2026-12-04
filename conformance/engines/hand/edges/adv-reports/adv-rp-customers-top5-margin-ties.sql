-- the 5 customer keys of the highest margin (ties by key; the blank row holds the unknown keys'
-- sales), their margin and loyalty points by key and name, and a total over those five
WITH f AS (
  SELECT c.CustomerKey, c.Customer, s.Quantity * s."Unit Price" AS amt,
    s.Quantity * CAST(s."Unit Cost" AS DECIMAL(38, 4)) AS cost, s."Loyalty Points" AS lp
  FROM Sales AS s LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
),
byk AS (
  SELECT CustomerKey, SUM(amt) - SUM(cost) AS margin FROM f GROUP BY CustomerKey
),
top5 AS (
  SELECT CustomerKey FROM byk WHERE margin IS NOT NULL
  ORDER BY round(margin, 6) DESC, CustomerKey NULLS FIRST LIMIT 5
),
core AS (
  SELECT CustomerKey, Customer, grouping(CustomerKey) = 1 AS t0, SUM(amt) - SUM(cost) AS margin, SUM(lp) AS lp
  FROM f WHERE EXISTS (SELECT 1 FROM top5 WHERE top5.CustomerKey IS NOT DISTINCT FROM f.CustomerKey)
  GROUP BY GROUPING SETS ((CustomerKey, Customer), ())
)
SELECT * FROM core
ORDER BY t0 DESC, round(margin, 6) DESC, CustomerKey NULLS FIRST, Customer COLLATE en_us NULLS FIRST
