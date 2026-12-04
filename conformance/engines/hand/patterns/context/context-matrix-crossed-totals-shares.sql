-- Germany and Australia: Category x Year with totals on both axes; share of the selected total
-- and share of the year's (column's) total over categories.
WITH s AS (
  SELECT cat.Category, d.Year, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE c.Country IN ('Germany', 'Australia')),
g AS (
  SELECT Category, Year, grouping(Category) = 1 AS ct, grouping(Year) = 1 AS yt, SUM(amt) AS sales
  FROM s GROUP BY CUBE (Category, Year)),
ys AS (SELECT Year, SUM(amt) AS v FROM s GROUP BY ALL),
tot AS (SELECT SUM(amt) AS v FROM s)
SELECT g.Category, g.Year, g.ct, g.yt, g.sales, g.sales / (SELECT v FROM tot),
  g.sales / CASE WHEN g.yt THEN (SELECT v FROM tot) ELSE (SELECT v FROM ys WHERE ys.Year = g.Year) END
FROM g
ORDER BY g.ct DESC, g.Category, g.yt DESC, g.Year
