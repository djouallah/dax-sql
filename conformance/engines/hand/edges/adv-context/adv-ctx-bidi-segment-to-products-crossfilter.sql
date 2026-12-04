-- per segment: Product unfiltered; with Sales-Product both ways, the products the segment's sales
-- reach (VALUES adds Product's blank row for orphan product keys)
WITH g AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
s AS (
  SELECT c.Segment, s.ProductKey, s.ProductKey IN (SELECT ProductKey FROM Product) AS matched
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
m AS (
  SELECT g.Segment,
    (SELECT NULLIF(COUNT(*), 0) FROM Product) AS plain,
    (SELECT NULLIF(COUNT(DISTINCT ProductKey) FILTER (WHERE matched), 0) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS both_,
    (SELECT NULLIF(COUNT(DISTINCT ProductKey) FILTER (WHERE matched) + MAX(CASE WHEN matched IS NOT TRUE THEN 1 ELSE 0 END), 0)
       FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS vals
  FROM g
)
SELECT * FROM m WHERE plain IS NOT NULL OR both_ IS NOT NULL OR vals IS NOT NULL
ORDER BY Segment NULLS FIRST
