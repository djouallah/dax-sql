-- per Product[Color] (with Product's blank row merged into the stored blank): sales by color;
-- ALL(Customer) and ALLSELECTED(Customer) remove filters on Customer, but the color still reaches
-- Customer through Sales (both ways): the customers the color's sales reach
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Color, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
m AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer k WHERE k.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color)) AS n
  FROM c
)
SELECT Color, amt, n, n FROM m WHERE amt IS NOT NULL OR n IS NOT NULL
ORDER BY Color NULLS FIRST
