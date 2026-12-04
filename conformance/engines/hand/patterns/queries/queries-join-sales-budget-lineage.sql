-- Sales by year and category, each with the budget of the same year and category, blank where there
-- is none (both sides SUMMARIZECOLUMNS: only the pairs with a value).
WITH s AS (SELECT d.Year, c.Category, sum(x.Quantity * x."Net Price") AS sales
           FROM Sales x JOIN "Date" d ON d.Date = x."Order Date" JOIN Product p ON p.ProductKey = x.ProductKey
           LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey LEFT JOIN Category c ON c.CategoryKey = sc.CategoryKey
           GROUP BY ALL HAVING sum(x.Quantity * x."Net Price") IS NOT NULL),
b AS (SELECT y.Year, c.Category, sum(b.Budget) AS budget
      FROM Budget b JOIN (SELECT DISTINCT Year, YearMonth FROM "Date") y USING (YearMonth)
      LEFT JOIN Category c ON c.CategoryKey = b.CategoryKey
      GROUP BY ALL HAVING sum(b.Budget) IS NOT NULL)
SELECT s.Year, s.Category, s.sales, b.budget
FROM s LEFT JOIN b ON b.Year = s.Year AND b.Category = s.Category
ORDER BY s.Year, s.Category
