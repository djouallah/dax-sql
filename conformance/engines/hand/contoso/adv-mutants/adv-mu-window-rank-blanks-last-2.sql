-- ALL(Name, CategoryKey) with Product's blank row; RANK DENSE by Sales Amount descending (blank as 0)
-- within each CategoryKey.
WITH rows_ AS (SELECT DISTINCT Name, CategoryKey FROM Product UNION ALL SELECT NULL, NULL),
m AS (SELECT p.Name, p.CategoryKey, sum(s.Amount) AS a FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name, p.CategoryKey),
v AS (SELECT r.Name, r.CategoryKey, m.a FROM rows_ r LEFT JOIN m ON m.Name IS NOT DISTINCT FROM r.Name AND m.CategoryKey IS NOT DISTINCT FROM r.CategoryKey)
SELECT Name, CategoryKey, dense_rank() OVER (PARTITION BY CategoryKey ORDER BY coalesce(a, 0) DESC) FROM v
ORDER BY CategoryKey NULLS FIRST, Name NULLS FIRST
