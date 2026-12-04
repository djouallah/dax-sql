-- Categories with sales in both 2023 and 2024, with each year's sales.
WITH x AS (SELECT c.Category, d.Year, s.Quantity * s."Net Price" AS a
           FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey LEFT JOIN Category c ON c.CategoryKey = sc.CategoryKey),
a AS (SELECT Category, sum(a) AS v FROM x WHERE Year = 2023 GROUP BY ALL HAVING sum(a) IS NOT NULL),
b AS (SELECT Category, sum(a) AS v FROM x WHERE Year = 2024 GROUP BY ALL HAVING sum(a) IS NOT NULL)
SELECT a.Category, a.v, b.v FROM a JOIN b ON b.Category IS NOT DISTINCT FROM a.Category
ORDER BY a.Category
