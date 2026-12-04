-- Bikes and Accessories: Category > Subcategory with subtotals; level label and percent of parent
-- (subcategory of its category, category of the selected categories, total 1).
WITH s AS (
  SELECT cat.Category, sc.Subcategory, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  WHERE cat.Category IN ('Bikes', 'Accessories')),
g AS (
  SELECT Category, Subcategory, grouping(Category) = 1 AS ct, grouping(Subcategory) = 1 AS st, SUM(amt) AS sales
  FROM s GROUP BY ROLLUP (Category, Subcategory)),
cs AS (SELECT Category, SUM(amt) AS v FROM s GROUP BY ALL),
tot AS (SELECT SUM(amt) AS v FROM s)
SELECT g.Category, g.Subcategory, g.ct, g.st, g.sales,
  CASE WHEN NOT g.st THEN 'Subcategory' WHEN NOT g.ct THEN 'Category' ELSE 'Total' END,
  CASE WHEN NOT g.st THEN g.sales / (SELECT v FROM cs WHERE cs.Category = g.Category)
       WHEN NOT g.ct THEN g.sales / (SELECT v FROM tot) ELSE g.sales / g.sales END
FROM g
ORDER BY g.ct, g.Category, g.st, g.Subcategory
