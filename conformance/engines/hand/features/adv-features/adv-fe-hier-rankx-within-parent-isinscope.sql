-- DENSE rank (descending) of Sales Amount among the siblings: ALL of the level's column keeps the
-- levels above it filtered, so the others are blank (0), below any sale. Every row of Product's
-- hierarchy (its blank row too) gets a rank, so none is dropped; the grand total has no rank.
WITH dim AS (SELECT Category, Subcategory, Product FROM Product UNION ALL SELECT NULL, NULL, NULL),
f AS (SELECT p.Category, p.Subcategory, p.Product, s.Amount FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey),
prod AS (
  SELECT d.Category, d.Subcategory, d.Product, false AS tc, false AS ts, false AS tp,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category AND f.Subcategory IS NOT DISTINCT FROM d.Subcategory AND f.Product IS NOT DISTINCT FROM d.Product) AS amt
  FROM (SELECT DISTINCT * FROM dim) AS d
),
sub AS (
  SELECT d.Category, d.Subcategory, NULL AS Product, false AS tc, false AS ts, true AS tp,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category AND f.Subcategory IS NOT DISTINCT FROM d.Subcategory) AS amt
  FROM (SELECT DISTINCT Category, Subcategory FROM dim) AS d
),
cat AS (
  SELECT d.Category, NULL AS Subcategory, NULL AS Product, false AS tc, true AS ts, true AS tp,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category) AS amt
  FROM (SELECT DISTINCT Category FROM dim) AS d
),
r AS (
  SELECT *, dense_rank() OVER (PARTITION BY Category, Subcategory ORDER BY coalesce(amt, 0) DESC) AS rnk FROM prod
  UNION ALL SELECT *, dense_rank() OVER (PARTITION BY Category ORDER BY coalesce(amt, 0) DESC) FROM sub
  UNION ALL SELECT *, dense_rank() OVER (ORDER BY coalesce(amt, 0) DESC) FROM cat
  UNION ALL SELECT NULL, NULL, NULL, true, true, true, SUM(Amount), NULL FROM f
)
SELECT Category, Subcategory, Product, tc, ts, tp, amt, rnk FROM r
ORDER BY tc DESC, Category IS NOT NULL, lower(Category), ts DESC, Subcategory IS NOT NULL, lower(Subcategory), tp DESC, Product IS NOT NULL, lower(Product)
