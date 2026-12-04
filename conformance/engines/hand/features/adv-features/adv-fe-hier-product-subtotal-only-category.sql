-- Category with a subtotal, Subcategory always grouped: Level is Subcategory on every row, never
-- blank, so every pair of Product (its blank row too) and every Subcategory under the total. The
-- share removes Subcategory: over the Category, or over everything under the total.
WITH dim AS (SELECT DISTINCT Category, Subcategory FROM Product UNION ALL SELECT NULL, NULL),
f AS (SELECT p.Category, p.Subcategory, s.Amount FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey),
r AS (
  SELECT d.Category, d.Subcategory, false AS tc,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category AND f.Subcategory IS NOT DISTINCT FROM d.Subcategory) AS amt,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category) AS parent
  FROM dim AS d
  UNION ALL
  SELECT NULL, d.Subcategory, true,
    (SELECT SUM(Amount) FROM f WHERE f.Subcategory IS NOT DISTINCT FROM d.Subcategory),
    (SELECT SUM(Amount) FROM f)
  FROM (SELECT DISTINCT Subcategory FROM dim) AS d
)
SELECT Category, Subcategory, tc, amt, 'Subcategory' AS lvl, amt / parent AS share
FROM r ORDER BY tc DESC, Category IS NOT NULL, lower(Category), Subcategory IS NOT NULL, lower(Subcategory)
