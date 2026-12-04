-- Per color (with Product's blank row): the filter arguments see the cell's color.
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
cs AS (SELECT c.Color, (SELECT SUM(Amount) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS amt FROM c),
m AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM cs WHERE cs.Color IS NOT DISTINCT FROM c.Color AND cs.amt > 100 AND cs.Color = 'Red') AS both_,
    (SELECT SUM(amt) FROM cs WHERE cs.Color IS NOT DISTINCT FROM c.Color AND cs.amt > 100) AS vals,
    (SELECT SUM(amt) FROM cs WHERE cs.amt > 100) AS alls
  FROM c)
SELECT * FROM m WHERE COALESCE(both_, vals, alls) IS NOT NULL ORDER BY Color NULLS FIRST
