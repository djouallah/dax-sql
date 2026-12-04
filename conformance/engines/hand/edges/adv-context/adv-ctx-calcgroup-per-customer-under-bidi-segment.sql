-- per segment and color (Red, Blue): sales divided by the distinct nonblank customer keys of the
-- sales under both
WITH s AS (
  SELECT c.Segment, p.Color, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE p.Color IN ('Red', 'Blue')
),
m AS (
  SELECT Segment, Color,
    CASE WHEN COUNT(DISTINCT CustomerKey) > 0 THEN SUM(amt) / COUNT(DISTINCT CustomerKey) END AS v
  FROM s GROUP BY Segment, Color
)
SELECT * FROM m WHERE v IS NOT NULL
ORDER BY Segment NULLS FIRST, Color NULLS FIRST
