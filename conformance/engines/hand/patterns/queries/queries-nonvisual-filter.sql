-- 2024 (a filter that ALLSELECTED does not restore) and three categories: sales by year and
-- category, and their share of the three categories' sales over every year.
WITH x AS (SELECT c.Category, d.Year, s.Quantity * s."Net Price" AS a
           FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
           WHERE c.Category IN ('Bikes', 'Accessories', 'Clothing')),
tot AS (SELECT sum(a) AS t FROM x)
SELECT Year, Category, sum(a), sum(a) / any_value(tot.t)
FROM x, tot WHERE Year = 2024
GROUP BY ALL
ORDER BY Year, Category
