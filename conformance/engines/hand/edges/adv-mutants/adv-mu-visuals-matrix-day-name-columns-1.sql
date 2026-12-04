-- Quantity Or Zero (Total Quantity, 0 when blank: never blank) per Brand (Product's values and its
-- blank row: sales of no product, with product 15's) and per Day Name (grouped with its sort-by
-- Weekday; Date's blank row too), with a total row and a total column: every brand meets every
-- day; the column headers, then the body with each cell's column index (total last)
WITH brands AS (
  SELECT DISTINCT Brand FROM Product UNION SELECT NULL
), days AS (
  SELECT DISTINCT Weekday, "Day Name" FROM "Date" UNION SELECT NULL, NULL
), f AS (
  SELECT p.Brand, d.Weekday, d."Day Name", s.Quantity
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
), grid AS (
  SELECT b.Brand, x.Weekday, x."Day Name", false AS rt, false AS ct FROM brands AS b CROSS JOIN days AS x
  UNION ALL SELECT Brand, NULL, NULL, false, true FROM brands
  UNION ALL SELECT NULL, Weekday, "Day Name", true, false FROM days
  UNION ALL SELECT NULL, NULL, NULL, true, true
), core AS (
  SELECT g.*, coalesce((SELECT SUM(f.Quantity) FROM f
      WHERE (g.rt OR f.Brand IS NOT DISTINCT FROM g.Brand)
        AND (g.ct OR (f.Weekday IS NOT DISTINCT FROM g.Weekday AND f."Day Name" IS NOT DISTINCT FROM g."Day Name"))), 0) AS qty
  FROM grid AS g
)
SELECT Weekday, "Day Name", ct FROM core GROUP BY Weekday, "Day Name", ct ORDER BY ct, Weekday NULLS FIRST, "Day Name" NULLS FIRST;
WITH brands AS (
  SELECT DISTINCT Brand FROM Product UNION SELECT NULL
), days AS (
  SELECT DISTINCT Weekday, "Day Name" FROM "Date" UNION SELECT NULL, NULL
), f AS (
  SELECT p.Brand, d.Weekday, d."Day Name", s.Quantity
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
), grid AS (
  SELECT b.Brand, x.Weekday, x."Day Name", false AS rt, false AS ct FROM brands AS b CROSS JOIN days AS x
  UNION ALL SELECT Brand, NULL, NULL, false, true FROM brands
  UNION ALL SELECT NULL, Weekday, "Day Name", true, false FROM days
  UNION ALL SELECT NULL, NULL, NULL, true, true
), core AS (
  SELECT g.*, coalesce((SELECT SUM(f.Quantity) FROM f
      WHERE (g.rt OR f.Brand IS NOT DISTINCT FROM g.Brand)
        AND (g.ct OR (f.Weekday IS NOT DISTINCT FROM g.Weekday AND f."Day Name" IS NOT DISTINCT FROM g."Day Name"))), 0) AS qty
  FROM grid AS g
), sec AS (
  SELECT Weekday, "Day Name", ct, row_number() OVER (ORDER BY ct, Weekday NULLS FIRST, "Day Name" NULLS FIRST) - 1 AS ix
  FROM (SELECT DISTINCT Weekday, "Day Name", ct FROM core)
)
SELECT c.Brand, c.rt, c.qty, sec.ix
FROM core AS c JOIN sec ON sec.ct = c.ct AND sec.Weekday IS NOT DISTINCT FROM c.Weekday AND sec."Day Name" IS NOT DISTINCT FROM c."Day Name"
ORDER BY c.rt DESC, c.Brand IS NOT NULL, lower(c.Brand), sec.ix
