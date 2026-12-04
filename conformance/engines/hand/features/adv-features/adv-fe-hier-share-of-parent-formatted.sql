-- Share of Parent by Category > Subcategory: a subcategory over its category, a category over the
-- total, the total 1; the Fmt items give its format string 0.00% and the value formatted with it
WITH p AS (SELECT ProductKey, Category, Subcategory FROM Product UNION ALL SELECT NULL, NULL, NULL),
f AS (SELECT p.Category, p.Subcategory, s.Amount FROM p LEFT JOIN Sales s USING (ProductKey)),
g AS (SELECT Category, Subcategory, grouping(Category) = 1 AS tc, grouping(Subcategory) = 1 AS ts, SUM(Amount) AS sales
      FROM f GROUP BY ROLLUP (Category, Subcategory)),
c AS (SELECT Category, sales AS csales FROM g WHERE ts AND NOT tc),
t AS (SELECT sales AS tot FROM g WHERE tc),
r AS (
  SELECT g.Category, g.Subcategory, g.tc, g.ts,
    CASE WHEN g.tc THEN 1 WHEN g.ts THEN g.sales / NULLIF(t.tot, 0) ELSE g.sales / NULLIF(c.csales, 0) END AS share
  FROM g CROSS JOIN t LEFT JOIN c ON c.Category IS NOT DISTINCT FROM g.Category
)
SELECT Category, Subcategory, tc, ts, share, '0.00%' AS fmt,
  CASE WHEN share IS NULL THEN '' ELSE format('{:.2f}', round(share * 100, 2)) || '%' END AS formatted
FROM r
ORDER BY tc DESC, Category IS NOT NULL, lower(Category), ts DESC, Subcategory IS NOT NULL, lower(Subcategory)
