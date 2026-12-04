-- 2023 and 2024 sales by year and (category, subcategory) as one level, with a subtotal per year.
WITH s AS (
  SELECT d.Year, c.Category, sc.Subcategory, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year IN (2023, 2024))
SELECT Year, Category, Subcategory, sum(amt), false AS cs, false FROM s GROUP BY Year, Category, Subcategory
UNION ALL SELECT Year, NULL, NULL, sum(amt), true, true FROM s GROUP BY Year
ORDER BY Year, cs, Category, Subcategory
