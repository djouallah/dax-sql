-- Yellow products' sales by category > subcategory and fiscal year, with every subtotal: per
-- category, per fiscal year, and the corner; only the cells with sales.
WITH x AS (SELECT c.Category, sc.Subcategory, d."Fiscal Year" AS fy, s.Quantity * s."Net Price" AS a
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s."Order Date"
           JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
           WHERE p.Color = 'Yellow')
SELECT CASE WHEN grouping(Category) = 0 THEN Category END AS Category,
  CASE WHEN grouping(Subcategory) = 0 THEN Subcategory END AS Subcategory,
  CASE WHEN grouping(fy) = 0 THEN fy END AS fy,
  grouping(Category) = 1 AS t1, grouping(Subcategory) = 1 AS t2, grouping(fy) = 1 AS t3, sum(a) AS sales
FROM x
GROUP BY GROUPING SETS ((Category, Subcategory, fy), (Category, Subcategory), (Category, fy), (Category), (fy), ())
HAVING sum(a) IS NOT NULL
ORDER BY t1 DESC, Category, t2 DESC, Subcategory, t3 DESC, fy
