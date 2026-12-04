-- Brand rows by Color columns with totals both ways: sales and the brand's rank (descending, skip)
-- among all brands' sales in the same color (a total row ranks its total among the brands: 1).
WITH bc AS (
  SELECT p.Brand AS b, p.Color AS col, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY CUBE (p.Brand, p.Color)
), g AS (
  -- CUBE gives NULL for the rolled-up level: brands and colors are never NULL in Product
  SELECT b, col, b IS NULL AS rt, col IS NULL AS ct, amt FROM bc WHERE amt IS NOT NULL
), core AS (
  SELECT g.b, g.col, g.rt, g.ct, g.amt,
         1 + (SELECT COUNT(*) FROM g x WHERE NOT x.rt AND x.ct = g.ct AND x.col IS NOT DISTINCT FROM g.col AND x.amt > g.amt) AS rnk
  FROM g
), sec AS (
  SELECT col, ct, row_number() OVER (ORDER BY ct, col) - 1 AS ix FROM (SELECT DISTINCT col, ct FROM core)
)
SELECT col, ct FROM sec ORDER BY ix;
WITH bc AS (
  SELECT p.Brand AS b, p.Color AS col, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY CUBE (p.Brand, p.Color)
), g AS (
  -- CUBE gives NULL for the rolled-up level: brands and colors are never NULL in Product
  SELECT b, col, b IS NULL AS rt, col IS NULL AS ct, amt FROM bc WHERE amt IS NOT NULL
), core AS (
  SELECT g.b, g.col, g.rt, g.ct, g.amt,
         1 + (SELECT COUNT(*) FROM g x WHERE NOT x.rt AND x.ct = g.ct AND x.col IS NOT DISTINCT FROM g.col AND x.amt > g.amt) AS rnk
  FROM g
), sec AS (
  SELECT col, ct, row_number() OVER (ORDER BY ct, col) - 1 AS ix FROM (SELECT DISTINCT col, ct FROM core)
)
SELECT c.b, c.rt, c.amt, c.rnk, sec.ix FROM core c JOIN sec ON sec.ct = c.ct AND sec.col IS NOT DISTINCT FROM c.col
ORDER BY c.rt DESC, c.b, sec.ix
