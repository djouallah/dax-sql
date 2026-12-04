-- 1: total and twice; 2: per category (Category's blank row too) sales and twice; 3: the two colors
-- (Product's blank row too) with the most sales, by color
SELECT sum(Amount), sum(Amount) * 2 FROM Sales;
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     v AS (SELECT c.Category, (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey)
                               WHERE p.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS s FROM cats c)
SELECT Category, s, s * 2 FROM v WHERE s IS NOT NULL ORDER BY Category NULLS FIRST;
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     v AS (SELECT c.Color, (SELECT sum(s.Amount) FROM Sales s LEFT JOIN Product p USING (ProductKey)
                            WHERE p.Color IS NOT DISTINCT FROM c.Color) AS s FROM colors c),
     r AS (SELECT Color, rank() OVER (ORDER BY coalesce(s, 0) DESC) AS rk FROM v)
SELECT Color FROM r WHERE rk <= 2 ORDER BY Color NULLS FIRST
