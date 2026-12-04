-- per brand: COUNTROWS(Customer) of the customers the brand's sales reach (both ways); one way or
-- none, Customer is not filtered
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Brand, s.CustomerKey
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
m AS (
  SELECT b.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer c WHERE c.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand)) AS both_,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer) AS oneway,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer) AS none_
  FROM b
)
SELECT * FROM m WHERE both_ IS NOT NULL OR oneway IS NOT NULL OR none_ IS NOT NULL
ORDER BY Brand NULLS FIRST
