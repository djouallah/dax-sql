-- Per color of ALL (with Product's blank row): kept intersects with Red/Blue; replaced is Red + Blue.
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT c.Color,
  (SELECT SUM(Amount) FROM s WHERE s.Color = c.Color AND s.Color IN ('Red', 'Blue')),
  (SELECT SUM(Amount) FROM s WHERE s.Color IN ('Red', 'Blue'))
FROM c ORDER BY c.Color NULLS FIRST
