-- per brand that has a red product: red sales in Germany; Germany's sales of the brand (any
-- color); red sales of the brand (any country)
WITH s AS (
  SELECT p.Brand, p.Color, k.Country, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer k ON k.CustomerKey = s.CustomerKey
),
b AS (SELECT DISTINCT Brand FROM Product WHERE Color = 'Red'),
m AS (
  SELECT b.Brand,
    (SELECT SUM(amt) FROM s WHERE s.Brand = b.Brand AND Color = 'Red' AND Country = 'Germany') AS a,
    (SELECT SUM(amt) FROM s WHERE s.Brand = b.Brand AND Country = 'Germany') AS c,
    (SELECT SUM(amt) FROM s WHERE s.Brand = b.Brand AND Color = 'Red') AS d
  FROM b
)
SELECT * FROM m WHERE a IS NOT NULL OR c IS NOT NULL OR d IS NOT NULL ORDER BY Brand
