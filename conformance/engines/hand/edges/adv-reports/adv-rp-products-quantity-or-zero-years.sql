-- matrix Product (key, name) rows and Year columns of Quantity Or Zero: never blank, so every product
-- (and Product's blank row) by every year (and Date's blank row), with totals both ways
WITH pr AS (SELECT ProductKey, Product, false AS t0 FROM Product UNION ALL SELECT NULL, NULL, false UNION ALL SELECT NULL, NULL, true),
yr AS (SELECT DISTINCT Year, false AS t1 FROM "Date" UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
f AS (
  SELECT p.ProductKey AS pk, d.Year AS y, s.Quantity AS q
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
),
core AS (
  SELECT pr.ProductKey, pr.Product, pr.t0, yr.Year, yr.t1,
    coalesce((SELECT SUM(q) FROM f WHERE (pr.t0 OR f.pk IS NOT DISTINCT FROM pr.ProductKey)
      AND (yr.t1 OR f.y IS NOT DISTINCT FROM yr.Year)), 0) AS q
  FROM pr CROSS JOIN yr
),
sec AS (
  SELECT Year, t1, row_number() OVER (ORDER BY t1, Year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT Year, t1 FROM core)
)
SELECT Year, t1 FROM sec ORDER BY ix;
WITH pr AS (SELECT ProductKey, Product, false AS t0 FROM Product UNION ALL SELECT NULL, NULL, false UNION ALL SELECT NULL, NULL, true),
yr AS (SELECT DISTINCT Year, false AS t1 FROM "Date" UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
f AS (
  SELECT p.ProductKey AS pk, d.Year AS y, s.Quantity AS q
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
),
core AS (
  SELECT pr.ProductKey, pr.Product, pr.t0, yr.Year, yr.t1,
    coalesce((SELECT SUM(q) FROM f WHERE (pr.t0 OR f.pk IS NOT DISTINCT FROM pr.ProductKey)
      AND (yr.t1 OR f.y IS NOT DISTINCT FROM yr.Year)), 0) AS q
  FROM pr CROSS JOIN yr
),
sec AS (
  SELECT Year, t1, row_number() OVER (ORDER BY t1, Year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT Year, t1 FROM core)
)
SELECT c.ProductKey, c.Product, c.t0, c.q, sec.ix
FROM core AS c JOIN sec ON sec.Year IS NOT DISTINCT FROM c.Year AND sec.t1 = c.t1
ORDER BY c.t0 DESC, c.ProductKey NULLS FIRST, c.Product COLLATE en_us NULLS FIRST, sec.ix
