-- Retail role: only the sales of Retail customers are visible (unmatched customers are the hidden
-- blank row). Per Product[Color] (Product's blank row merged into the stored blank): ALL(Customer)
-- and ALLSELECTED(Customer) cannot bring back hidden customers; the color still reaches Customer
-- through Sales (both ways).
WITH vc AS (SELECT * FROM Customer WHERE lower(Segment) = 'retail'),
c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Color, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s JOIN vc ON vc.CustomerKey = s.CustomerKey
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
m AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM vc WHERE vc.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color)) AS n
  FROM c
)
SELECT Color, amt, n, n FROM m WHERE amt IS NOT NULL OR n IS NOT NULL
ORDER BY Color NULLS FIRST
