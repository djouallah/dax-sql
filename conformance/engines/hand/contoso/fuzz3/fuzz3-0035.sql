-- Each color (Product's blank row too): the largest quantity; twice the average price plus the sales.
WITH c AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
r AS (SELECT c.Color,
             (SELECT max(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = c.Color) AS m0,
             (SELECT avg(Price) FROM Product p WHERE p.Color = c.Color) AS ap,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = c.Color) AS sa
      FROM c)
SELECT Color, m0, CASE WHEN ap IS NULL AND sa IS NULL THEN NULL ELSE coalesce(ap, 0) * 2 + coalesce(sa, 0) END AS m1
FROM r WHERE m0 IS NOT NULL OR ap IS NOT NULL OR sa IS NOT NULL
