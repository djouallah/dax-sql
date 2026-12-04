-- Total Quantity per Brand (sales of no product: the blank Brand, with product 15's) and per
-- Day Name (grouped with its sort-by Weekday), with a total row and a total column; the column
-- headers, then the body with each cell's column index (the headers' order: total last)
WITH f AS (
  SELECT p.Brand, d.Weekday, d."Day Name", s.Quantity
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  JOIN "Date" AS d ON d."Date" = s."Order Date"
), core AS (
  SELECT Brand, Weekday, "Day Name",
    grouping(Brand) = 1 AS rt, grouping(Weekday) = 1 AS ct, SUM(Quantity) AS qty
  FROM f
  GROUP BY GROUPING SETS ((Brand, Weekday, "Day Name"), (Brand), (Weekday, "Day Name"), ())
  HAVING SUM(Quantity) IS NOT NULL
)
SELECT Weekday, "Day Name", ct FROM core GROUP BY Weekday, "Day Name", ct ORDER BY ct, Weekday, "Day Name";
WITH f AS (
  SELECT p.Brand, d.Weekday, d."Day Name", s.Quantity
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  JOIN "Date" AS d ON d."Date" = s."Order Date"
), core AS (
  SELECT Brand, Weekday, "Day Name",
    grouping(Brand) = 1 AS rt, grouping(Weekday) = 1 AS ct, SUM(Quantity) AS qty
  FROM f
  GROUP BY GROUPING SETS ((Brand, Weekday, "Day Name"), (Brand), (Weekday, "Day Name"), ())
  HAVING SUM(Quantity) IS NOT NULL
), sec AS (
  SELECT Weekday, "Day Name", ct, row_number() OVER (ORDER BY ct, Weekday, "Day Name") - 1 AS ix
  FROM (SELECT DISTINCT Weekday, "Day Name", ct FROM core)
)
SELECT c.Brand, c.rt, c.qty, sec.ix
FROM core AS c JOIN sec ON sec.ct = c.ct AND sec.Weekday IS NOT DISTINCT FROM c.Weekday AND sec."Day Name" IS NOT DISTINCT FROM c."Day Name"
ORDER BY c.rt DESC, c.Brand IS NOT NULL, lower(c.Brand), sec.ix
