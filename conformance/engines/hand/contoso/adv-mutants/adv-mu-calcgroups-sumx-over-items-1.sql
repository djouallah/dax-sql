-- By category (with Category's blank row), 2024: Current + PY, and plain sales.
WITH cats AS (SELECT Category, CategoryKey FROM Category UNION ALL SELECT NULL, NULL),
sc AS (SELECT p.CategoryKey, d.Year, sum(s.Amount) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN "Date" d ON d.Date = s.OrderDate GROUP BY ALL),
r AS (SELECT c.Category, (SELECT v FROM sc WHERE sc.CategoryKey IS NOT DISTINCT FROM c.CategoryKey AND Year = 2024) AS cur,
             (SELECT v FROM sc WHERE sc.CategoryKey IS NOT DISTINCT FROM c.CategoryKey AND Year = 2023) AS py FROM cats c)
SELECT Category, CASE WHEN cur IS NULL AND py IS NULL THEN NULL ELSE coalesce(cur, 0) + coalesce(py, 0) END, cur
FROM r WHERE cur IS NOT NULL OR py IS NOT NULL ORDER BY Category NULLS FIRST
