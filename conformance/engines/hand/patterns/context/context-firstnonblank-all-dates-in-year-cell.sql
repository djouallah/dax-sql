-- 'Date'[Date] is the Date table's key: a filter on it removes the cell's year filter, so each
-- category's first date from 2024-02-29 and last date up to it with sales, whatever the year, on
-- every year row, Date's blank row included (a group: these are not blank there).
WITH s AS (
  SELECT c.Category AS cat, d.Year AS y, d.Date AS dt, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
fl AS (SELECT cat, min(dt) FILTER (WHERE dt >= DATE '2024-02-29') AS f, max(dt) FILTER (WHERE dt <= DATE '2024-02-29') AS l
       FROM s GROUP BY cat),
yrs AS (SELECT DISTINCT Year AS y FROM "Date" UNION ALL SELECT NULL),
g AS (SELECT cat, y, sum(amt) AS a FROM s GROUP BY cat, y)
SELECT fl.cat, yrs.y, g.a, fl.f, fl.l
FROM fl CROSS JOIN yrs LEFT JOIN g ON g.cat = fl.cat AND g.y = yrs.y
WHERE g.a IS NOT NULL OR fl.f IS NOT NULL OR fl.l IS NOT NULL
ORDER BY fl.cat, yrs.y NULLS FIRST
