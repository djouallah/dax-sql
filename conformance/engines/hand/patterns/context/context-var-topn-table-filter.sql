-- Year x Category: sales, and the sales of the cell's top three colors (by the cell's sales, then color).
WITH s AS (
  SELECT d.Year, cat.Category, p.Color, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  JOIN "Date" d ON d."Date" = s."Order Date"),
cc AS (SELECT Year, Category, Color, SUM(amt) AS v FROM s GROUP BY ALL),
r AS (SELECT *, row_number() OVER (PARTITION BY Year, Category ORDER BY v DESC, Color) AS rn FROM cc)
SELECT Year, Category, SUM(v), SUM(v) FILTER (WHERE rn <= 3) FROM r GROUP BY ALL ORDER BY Year, Category
