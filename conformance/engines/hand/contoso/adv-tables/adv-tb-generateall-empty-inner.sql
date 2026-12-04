-- Per category (Category has its blank row), the cities (Customer has its blank row) whose sales
-- in that category are over 500; a category with none kept with a blank city.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
     s AS (SELECT p.CategoryKey, c.City, sum(f.Amount) AS s
           FROM Sales f JOIN Product p ON p.ProductKey = f.ProductKey JOIN Customer c ON c.CustomerKey = f.CustomerKey
           GROUP BY p.CategoryKey, c.City),
     hit AS (SELECT k.Category, k.CategoryKey, ci.City
             FROM cats k CROSS JOIN cities ci
             JOIN s ON s.CategoryKey IS NOT DISTINCT FROM k.CategoryKey AND s.City IS NOT DISTINCT FROM ci.City
             WHERE s.s > 500)
SELECT Category, City FROM hit
UNION ALL
SELECT k.Category, NULL FROM cats k WHERE NOT EXISTS (SELECT 1 FROM hit h WHERE h.CategoryKey IS NOT DISTINCT FROM k.CategoryKey)
ORDER BY 1 NULLS FIRST, 2 NULLS FIRST
