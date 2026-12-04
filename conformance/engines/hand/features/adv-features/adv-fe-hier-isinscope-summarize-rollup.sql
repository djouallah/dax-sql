-- SUMMARIZE with ROLLUP over Sales' pairs: the detail rows, a row per Category, a grand total
WITH f AS (SELECT p.Category, p.Subcategory, s.Amount FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey),
r AS (
  SELECT Category, Subcategory, SUM(Amount) AS amt, 'Subcategory' AS lvl, false AS st, false AS ct FROM f GROUP BY ALL
  UNION ALL SELECT Category, NULL, SUM(Amount), 'Category', true, false FROM f GROUP BY ALL
  UNION ALL SELECT NULL, NULL, SUM(Amount), 'Total', true, true FROM f
)
SELECT Category, Subcategory, amt, lvl, st, ct FROM r
ORDER BY ct, Category IS NOT NULL, lower(Category), st, Subcategory IS NOT NULL, lower(Subcategory)
