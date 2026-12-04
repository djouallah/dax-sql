-- Category rollup with the blank row of Product (Level is never blank)
WITH p AS (SELECT ProductKey, Category FROM Product UNION ALL SELECT NULL, NULL),
f AS (SELECT p.Category, s.Amount, s.Quantity FROM p LEFT JOIN Sales s USING (ProductKey)),
g AS (SELECT Category, grouping(Category) = 1 AS tc, SUM(Amount) AS sales, SUM(Quantity) AS qty FROM f GROUP BY ROLLUP (Category)),
t AS (SELECT sales AS tot FROM g WHERE tc)
SELECT Category, tc, CASE WHEN tc THEN 'Total' ELSE 'Category' END AS level,
  CASE WHEN tc THEN 1 ELSE sales / NULLIF(tot, 0) END AS share, qty
FROM g, t
ORDER BY tc DESC, Category IS NOT NULL, lower(Category)
