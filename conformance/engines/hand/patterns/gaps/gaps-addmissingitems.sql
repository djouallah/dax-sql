-- Every colour of Product, plus the blank row Product (one side of Sales) holds, with its sales only when they exceed 500000.
WITH s AS (
  SELECT p.Color, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY p.Color
)
SELECT c.Color, CASE WHEN s.amt > 500000 THEN s.amt END
FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL) c LEFT JOIN s ON s.Color IS NOT DISTINCT FROM c.Color
