-- Bike sales by year and quarter, with year subtotals and the grand total. Each row's filter is
-- its group's Sales rows: the same dates a year before, among those rows (none can be), and the
-- quarter filter removed still leaves those rows.
WITH s AS (
  SELECT d.Year, d.Quarter, d.Date, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes'),
g AS (
  SELECT Year, Quarter, grouping(Year) = 1 AS ys, grouping(Quarter) = 1 AS qs, sum(amt) AS amt
  FROM s GROUP BY ROLLUP (Year, Quarter)),
ing AS (SELECT g.Year AS gy, g.Quarter AS gq, g.ys, g.qs, s.* FROM g JOIN s ON (g.ys OR s.Year = g.Year) AND (g.qs OR s.Quarter = g.Quarter))
SELECT g.Year, g.Quarter, g.amt,
  (SELECT sum(a.amt) FROM ing a WHERE a.gy IS NOT DISTINCT FROM g.Year AND a.gq IS NOT DISTINCT FROM g.Quarter AND a.ys = g.ys AND a.qs = g.qs
     AND a.Date IN (SELECT b.Date - INTERVAL 1 YEAR FROM ing b WHERE b.gy IS NOT DISTINCT FROM g.Year AND b.gq IS NOT DISTINCT FROM g.Quarter AND b.ys = g.ys AND b.qs = g.qs)),
  g.amt, g.ys, g.qs
FROM g ORDER BY g.ys, g.Year, g.qs, g.Quarter
