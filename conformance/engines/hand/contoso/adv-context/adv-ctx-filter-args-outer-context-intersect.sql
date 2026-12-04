-- Per color of VALUES (with Product's blank row): the filter arguments are evaluated in the empty
-- outer context and replace the row's color.
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
cs AS (SELECT c.Color, (SELECT SUM(Amount) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS amt FROM c)
SELECT c.Color,
  (SELECT SUM(amt) FROM cs WHERE cs.amt > 100 AND cs.Color = 'Red'),
  (SELECT SUM(amt) FROM cs WHERE cs.amt > 100),
  (SELECT SUM(amt) FROM cs WHERE cs.amt > 100)
FROM c ORDER BY c.Color NULLS FIRST
