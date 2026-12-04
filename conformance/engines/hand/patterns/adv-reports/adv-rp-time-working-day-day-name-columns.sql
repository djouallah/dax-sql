-- 2024 working days: Category rows by Day Name columns (sorted by Weekday) with totals both ways;
-- the column headers, then the body with each cell's column index (total column last).
WITH f AS (
  SELECT c.Category AS cat, d."Day Name" AS dn, d.Weekday AS wd, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d."Working Day" AND d."Year" = 2024
), core AS (
  SELECT cat, dn, wd, grouping(cat) = 1 AS rt, grouping(dn) = 1 AS ct, SUM(amt) AS amt
  FROM f GROUP BY CUBE (cat, (dn, wd)) HAVING SUM(amt) IS NOT NULL
), sec AS (
  SELECT dn, wd, ct, row_number() OVER (ORDER BY ct, wd, dn) - 1 AS ix FROM (SELECT DISTINCT dn, wd, ct FROM core)
)
SELECT dn, wd, ct FROM sec ORDER BY ix;
WITH f AS (
  SELECT c.Category AS cat, d."Day Name" AS dn, d.Weekday AS wd, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d."Working Day" AND d."Year" = 2024
), core AS (
  SELECT cat, dn, wd, grouping(cat) = 1 AS rt, grouping(dn) = 1 AS ct, SUM(amt) AS amt
  FROM f GROUP BY CUBE (cat, (dn, wd)) HAVING SUM(amt) IS NOT NULL
), sec AS (
  SELECT dn, wd, ct, row_number() OVER (ORDER BY ct, wd, dn) - 1 AS ix FROM (SELECT DISTINCT dn, wd, ct FROM core)
)
SELECT c.cat, c.rt, c.amt, sec.ix FROM core c JOIN sec ON sec.ct = c.ct AND sec.wd IS NOT DISTINCT FROM c.wd AND sec.dn IS NOT DISTINCT FROM c.dn
ORDER BY c.rt DESC, c.cat, sec.ix
