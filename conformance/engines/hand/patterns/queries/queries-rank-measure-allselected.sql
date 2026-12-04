-- Country x brand (four of each): sales, and the brand's rank among the four brands' sales in the
-- country (SKIP; a blank sales sorts last).
WITH c AS (SELECT DISTINCT Country FROM Customer WHERE Country IN ('France', 'Germany', 'United States', 'Australia')),
b AS (SELECT DISTINCT Brand FROM Product WHERE Brand IN ('Contoso', 'Fabrikam', 'Litware', 'Northwind')),
s AS (SELECT k.Country, p.Brand, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ALL),
x AS (SELECT c.Country, b.Brand, s.amt FROM c CROSS JOIN b LEFT JOIN s ON s.Country = c.Country AND s.Brand = b.Brand)
SELECT Country, Brand, amt, rank() OVER (PARTITION BY Country ORDER BY amt DESC NULLS LAST) FROM x ORDER BY Country, Brand
