-- ALL(Name, CategoryKey) with the blank row; running Sales Amount from the first row in
-- CategoryKey DESC (blank last), Name ASC order.
WITH rows_ AS (SELECT DISTINCT Name, CategoryKey FROM Product UNION ALL SELECT NULL, NULL),
m AS (SELECT p.Name, p.CategoryKey, sum(s.Amount) AS a FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name, p.CategoryKey),
v AS (SELECT r.Name, r.CategoryKey, m.a FROM rows_ r LEFT JOIN m ON m.Name IS NOT DISTINCT FROM r.Name AND m.CategoryKey IS NOT DISTINCT FROM r.CategoryKey)
SELECT Name, CategoryKey, sum(a) OVER (ORDER BY CategoryKey DESC NULLS LAST, Name NULLS FIRST ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM v
ORDER BY CategoryKey DESC NULLS LAST, Name NULLS FIRST
