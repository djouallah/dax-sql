-- Sales and distinct orders by category and year, with row, column and corner totals.
WITH x AS (SELECT c.Category, d.Year, s."Order Number" AS o, s.Quantity * s."Net Price" AS a
           FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey)
SELECT CASE WHEN grouping(Category) = 0 THEN Category END AS Category, CASE WHEN grouping(Year) = 0 THEN Year END AS Year,
  grouping(Category) = 1 AS rt, grouping(Year) = 1 AS ct, sum(a), count(DISTINCT o)
FROM x
GROUP BY GROUPING SETS ((Category, Year), (Category), (Year), ())
ORDER BY rt DESC, Category, ct DESC, Year
