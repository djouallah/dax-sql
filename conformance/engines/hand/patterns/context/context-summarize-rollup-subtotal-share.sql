-- Sales by category and year with ROLLUP; ISSUBTOTAL flags; the share of the category's sales
-- over every year (the group's Sales rows stay a filter: removing the year leaves the row's sales).
WITH s AS (
  SELECT cat.Category, d.Year, s.Quantity * s."Net Price" AS amt
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey LEFT JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  LEFT JOIN "Date" d ON d."Date" = s."Order Date"),
g AS (
  SELECT Category, Year, grouping(Category) = 1 AS ct, grouping(Year) = 1 AS yt, SUM(amt) AS sales
  FROM s GROUP BY ROLLUP (Category, Year))
SELECT Category, Year, sales, ct, yt, sales / sales
FROM g ORDER BY ct, Category, yt, Year
