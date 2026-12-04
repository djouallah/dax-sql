-- Orders holding a line of the row's category and a line of the other category.
WITH oc AS (
  SELECT DISTINCT s."Order Number" AS o, cat.Category
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey)
SELECT a.Category, b.Category, count(DISTINCT a.o)
FROM oc a JOIN oc b ON a.o = b.o
GROUP BY a.Category, b.Category
