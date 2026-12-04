-- The matrix core: sales and budget by category and year with row, column and corner totals (only
-- the cells with a value). Its column axis (year, total flag) is numbered from 0, totals last, years
-- ascending; each row is the core's cell with its column's number.
WITH s AS (SELECT c.Category, d.Year, x.Quantity * x."Net Price" AS a
           FROM Sales x JOIN "Date" d ON d.Date = x."Order Date" JOIN Product p ON p.ProductKey = x.ProductKey
           JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey),
b AS (SELECT c.Category, y.Year, b.Budget AS bud
      FROM Budget b JOIN (SELECT DISTINCT Year, YearMonth FROM "Date") y USING (YearMonth) JOIN Category c ON c.CategoryKey = b.CategoryKey),
u AS (SELECT Category, Year, a, NULL::DECIMAL(18,4) AS bud FROM s UNION ALL SELECT Category, Year, NULL, bud FROM b),
core AS (
  SELECT CASE WHEN grouping(Category) = 0 THEN Category END AS Category, CASE WHEN grouping(Year) = 0 THEN Year END AS Year,
    grouping(Category) = 1 AS rt, grouping(Year) = 1 AS ct, sum(a) AS sales, sum(bud) AS budget
  FROM u GROUP BY GROUPING SETS ((Category, Year), (Category), (Year), ())
  HAVING sum(a) IS NOT NULL OR sum(bud) IS NOT NULL),
cols AS (SELECT Year, ct, row_number() OVER (ORDER BY ct, Year) - 1 AS idx FROM (SELECT DISTINCT Year, ct FROM core))
SELECT core.Category, core.rt, core.sales, core.budget, cols.idx
FROM core JOIN cols ON cols.Year IS NOT DISTINCT FROM core.Year AND cols.ct = core.ct
ORDER BY core.rt DESC, core.Category, cols.idx
