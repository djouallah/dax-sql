-- The Axis filter does not reach Product (no relationship). Level is never blank, so every
-- Category/Subcategory pair of Product is there, its blank row (one side of Sales Product) too.
WITH dim AS (SELECT DISTINCT Category, Subcategory FROM Product UNION ALL SELECT NULL, NULL),
f AS (SELECT p.Category, p.Subcategory, s.Amount FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey),
sub AS (SELECT Category, Subcategory, SUM(Amount) AS amt FROM f GROUP BY ALL),
cat AS (SELECT Category, SUM(Amount) AS amt FROM f GROUP BY ALL),
tot AS (SELECT SUM(Amount) AS amt FROM f),
r AS (
  SELECT d.Category, false AS tc, d.Subcategory, false AS ts, sb.amt, 'Subcategory' AS lvl, sb.amt / c.amt AS share
  FROM dim AS d LEFT JOIN sub AS sb ON sb.Category IS NOT DISTINCT FROM d.Category AND sb.Subcategory IS NOT DISTINCT FROM d.Subcategory
  LEFT JOIN cat AS c ON c.Category IS NOT DISTINCT FROM d.Category
  UNION ALL
  SELECT d.Category, false, NULL, true, c.amt, 'Category', c.amt / t.amt
  FROM (SELECT DISTINCT Category FROM dim) AS d LEFT JOIN cat AS c ON c.Category IS NOT DISTINCT FROM d.Category CROSS JOIN tot AS t
  UNION ALL
  SELECT NULL, true, NULL, true, amt, 'Total', 1 FROM tot
)
SELECT Category, Subcategory, tc, ts, amt, lvl, share FROM r ORDER BY tc DESC, Category IS NOT NULL, lower(Category), ts DESC, Subcategory IS NOT NULL, lower(Subcategory)
