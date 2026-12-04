-- Matrix Category > Subcategory (subtotals) x Year: sales and margin %.
WITH f AS (SELECT cat.Category AS c, sc.Subcategory AS sc, d.Year AS y, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
           FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
core AS (SELECT c, sc, grouping(c) = 1 AS t0, grouping(sc) = 1 AS t1, y, grouping(y) = 1 AS t2,
           sum(amt) AS amt, (sum(amt) - sum(cost)) / nullif(sum(amt), 0) AS mp
         FROM f GROUP BY GROUPING SETS ((c, sc, y), (c, sc), (c, y), (c), (y), ())),
sec AS (SELECT y, t2, row_number() OVER (ORDER BY t2, y) - 1 AS ix FROM (SELECT DISTINCT y, t2 FROM core))
SELECT y, t2 FROM sec ORDER BY ix;
WITH f AS (SELECT cat.Category AS c, sc.Subcategory AS sc, d.Year AS y, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
           FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
core AS (SELECT c, sc, grouping(c) = 1 AS t0, grouping(sc) = 1 AS t1, y, grouping(y) = 1 AS t2,
           sum(amt) AS amt, (sum(amt) - sum(cost)) / nullif(sum(amt), 0) AS mp
         FROM f GROUP BY GROUPING SETS ((c, sc, y), (c, sc), (c, y), (c), (y), ())),
sec AS (SELECT y, t2, row_number() OVER (ORDER BY t2, y) - 1 AS ix FROM (SELECT DISTINCT y, t2 FROM core))
SELECT core.c, core.t0, core.sc, core.t1, core.amt, core.mp, sec.ix FROM core JOIN sec ON sec.y IS NOT DISTINCT FROM core.y AND sec.t2 = core.t2
ORDER BY core.t0 DESC, core.c, core.t1 DESC, core.sc, sec.ix
