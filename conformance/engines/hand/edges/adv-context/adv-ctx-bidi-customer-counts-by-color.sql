-- per color: the customers the color's sales reach; VALUES adds Customer's blank row when an orphan
-- customer key is among them; DISTINCTCOUNT counts a blank key as a value
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Color, s.CustomerKey,
         s.CustomerKey IN (SELECT CustomerKey FROM Customer) AS matched
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
m AS (
  SELECT c.Color,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey) FILTER (WHERE matched), 0) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS cr,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey) FILTER (WHERE matched)
       + MAX(CASE WHEN matched IS NOT TRUE THEN 1 ELSE 0 END), 0) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS vals,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey) FILTER (WHERE matched), 0) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS dist,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END), 0)
       FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS cust
  FROM c
)
SELECT * FROM m WHERE cr IS NOT NULL OR vals IS NOT NULL OR dist IS NOT NULL OR cust IS NOT NULL
ORDER BY Color NULLS FIRST
