-- Every year x category pair (both tables' values, with the blank row Direct Lake gives a table on
-- the one side of a relationship), with the budget of the year's months and the category.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
c AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
b AS (
  SELECT y.Year, c.Category, sum(b.Budget) AS amt
  FROM Budget b JOIN Category c ON c.CategoryKey = b.CategoryKey
  JOIN (SELECT DISTINCT Year, YearMonth FROM "Date") y ON y.YearMonth = b.YearMonth
  GROUP BY ALL)
SELECT y.Year, c.Category, b.amt
FROM y CROSS JOIN c LEFT JOIN b ON b.Year = y.Year AND b.Category = c.Category
ORDER BY y.Year NULLS FIRST, c.Category NULLS FIRST
