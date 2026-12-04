-- Year Total: ALLEXCEPT(Sales, Year) removes the category filter, keeps the year.
WITH s AS (
  SELECT d.Year AS y, c.Category AS cat, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
yt AS (SELECT y, sum(amt) AS t FROM s GROUP BY y),
-- Category is on the one side of a relationship: its blank row is a group too.
cats AS (SELECT DISTINCT Category AS cat FROM Category UNION ALL SELECT NULL)
SELECT yt.y, cats.cat, (SELECT sum(amt) FROM s WHERE s.y = yt.y AND s.cat IS NOT DISTINCT FROM cats.cat), yt.t
FROM yt, cats
ORDER BY yt.y, cats.cat NULLS FIRST
