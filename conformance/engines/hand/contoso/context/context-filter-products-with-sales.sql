-- Per category (with its blank row): its products with sales; blank (and dropped) when none.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     sold AS (SELECT p.CategoryKey, count(*) AS n FROM Product p
              WHERE (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) > 0
              GROUP BY p.CategoryKey)
SELECT c.Category, s.n FROM cats c JOIN sold s ON s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey
