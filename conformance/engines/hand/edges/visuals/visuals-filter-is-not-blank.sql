-- sales of a product whose Color is not blank, of a customer whose Segment is blank (the blank
-- row: a key no customer has) or Online; per Color and a grand total row:
-- Sales Amount, Customers = distinct CustomerKey (a blank key counts); rows with both blank dropped
WITH f AS (
  SELECT p.Color, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
  WHERE p.Color IS NOT NULL
    AND (c.CustomerKey IS NULL OR c.Segment IS NULL OR c.Segment = 'Online')
), g AS (
  SELECT Color, false AS tot, SUM(amt) AS amount, COUNT(DISTINCT coalesce(CustomerKey::VARCHAR, '<blank>')) AS customers
  FROM f GROUP BY Color
  UNION ALL
  SELECT NULL, true, SUM(amt), COUNT(DISTINCT coalesce(CustomerKey::VARCHAR, '<blank>')) FROM f
)
SELECT Color, tot, amount, customers FROM g
WHERE amount IS NOT NULL OR customers > 0
ORDER BY tot DESC, lower(Color) NULLS FIRST
