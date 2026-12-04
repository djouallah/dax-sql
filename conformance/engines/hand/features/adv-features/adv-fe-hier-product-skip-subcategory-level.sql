-- Category > Product with subtotals, Subcategory not grouped; Level is never blank, so every
-- Category/Product pair of Product is there, its blank row too. A product's share: REMOVEFILTERS of
-- Product leaves its Category.
WITH dim AS (SELECT DISTINCT Category, Product FROM Product UNION ALL SELECT NULL, NULL),
f AS (SELECT p.Category, p.Product, s.Amount FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey),
r AS (
  SELECT d.Category, d.Product, false AS tc, false AS tp,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category AND f.Product IS NOT DISTINCT FROM d.Product) AS amt,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category) AS parent, 'Product' AS lvl
  FROM dim AS d
  UNION ALL
  SELECT d.Category, NULL, false, true,
    (SELECT SUM(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM d.Category),
    (SELECT SUM(Amount) FROM f), 'Category'
  FROM (SELECT DISTINCT Category FROM dim) AS d
  UNION ALL
  SELECT NULL, NULL, true, true, (SELECT SUM(Amount) FROM f), NULL, 'Total'
)
SELECT Category, Product, tc, tp, amt, lvl, CASE WHEN lvl = 'Total' THEN 1 ELSE amt / parent END AS share
FROM r ORDER BY tc DESC, Category IS NOT NULL, lower(Category), tp DESC, Product IS NOT NULL, lower(Product)
