-- Per color of VALUES (with Product's blank row): the measure and CALCULATE(SUM) transition; a bare
-- SUM is the total; SUMX over all sales keeps those whose product's color is the row's.
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT c.Color,
  (SELECT SUM(Amount) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color),
  (SELECT SUM(Amount) FROM s),
  (SELECT SUM(Amount) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color),
  (SELECT SUM(CASE WHEN COALESCE(s.Color, '') = COALESCE(c.Color, '') THEN Amount END) FROM s)
FROM c ORDER BY c.Color NULLS FIRST
