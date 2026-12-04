-- Category x name x price of every product (with Product's blank row, which reaches Category's blank
-- row): per category, the row with the highest price.
WITH t AS (SELECT DISTINCT c.Category, p.Name, p.Price FROM Product p LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
           UNION SELECT NULL, NULL, NULL),
r AS (SELECT *, row_number() OVER (PARTITION BY Category ORDER BY coalesce(Price, 0) DESC) AS rn FROM t)
SELECT Category, Name, Price FROM r WHERE rn = 1 ORDER BY Category NULLS FIRST
