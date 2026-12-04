-- By category and month of 2022: sales; the last day up to the month's end and the first day from
-- its start on which the category has sales, in any year (the filter on the date replaces the
-- Date table's other filters).
WITH x AS (SELECT c.Category, s."Order Date" AS d, s.Quantity * s."Net Price" AS a
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey),
dd AS (SELECT Category, d FROM x GROUP BY ALL HAVING sum(a) IS NOT NULL),
m AS (SELECT "Year Month" AS ym, min(Date) AS lo, max(Date) AS hi FROM "Date" WHERE Year = 2022 GROUP BY ALL),
c AS (SELECT DISTINCT Category FROM Category WHERE Category IN ('Bikes', 'Clothing', 'Accessories', 'Components')),
g AS (
  SELECT c.Category, m.ym,
    (SELECT sum(a) FROM x WHERE x.Category = c.Category AND x.d BETWEEN m.lo AND m.hi) AS sales,
    (SELECT max(d) FROM dd WHERE dd.Category = c.Category AND dd.d <= m.hi AND dd.d IN (SELECT Date FROM "Date")) AS last_d,
    (SELECT min(d) FROM dd WHERE dd.Category = c.Category AND dd.d >= m.lo AND dd.d IN (SELECT Date FROM "Date")) AS first_d
  FROM c, m)
SELECT * FROM g WHERE sales IS NOT NULL OR last_d IS NOT NULL OR first_d IS NOT NULL
ORDER BY Category, ym
