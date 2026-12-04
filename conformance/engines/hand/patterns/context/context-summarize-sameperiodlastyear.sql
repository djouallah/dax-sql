-- 2024 bike sales by month: sales; inside SUMMARIZE the group's 2024 Sales rows stay a filter, so
-- moving the dates back a year leaves nothing (blank, twice); in ADDCOLUMNS the same month of 2023.
WITH s AS (
  SELECT d.Year, d.Month, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  JOIN "Date" d ON d."Date" = s."Order Date" WHERE cat.Category = 'Bikes'),
g AS (SELECT Year, Month, SUM(amt) AS sales FROM s WHERE Year = 2024 GROUP BY ALL)
SELECT Year, Month, sales, NULL::DOUBLE, NULL::DOUBLE, (SELECT SUM(amt) FROM s WHERE s.Year = g.Year - 1 AND s.Month = g.Month)
FROM g ORDER BY Year, Month
