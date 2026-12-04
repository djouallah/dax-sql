-- Product's blank row (Direct Lake: the one side of Sales Product) is a row of the matrix: Level is never blank
WITH p AS (SELECT "ProductKey", "Category", "Subcategory", "Product" FROM "Product" UNION ALL SELECT NULL, NULL, NULL, NULL),
f AS (SELECT p."Category" c, p."Subcategory" s, p."Product" pr, x."Amount" a
      FROM p LEFT JOIN "Sales" x ON x."ProductKey" = p."ProductKey"),
r AS (SELECT c, s, pr, grouping(c) = 1 AS gt, grouping(s) = 1 AS t1, grouping(pr) = 1 AS t2, SUM(a) AS amt
      FROM f GROUP BY ROLLUP (c, s, pr)),
o AS (
  SELECT r.*,
    CASE WHEN NOT t2 THEN 'Product' WHEN NOT t1 THEN 'Subcategory' WHEN NOT gt THEN 'Category' ELSE 'Total' END AS lvl,
    CASE WHEN NOT t2 THEN r.amt / NULLIF((SELECT q.amt FROM r q WHERE q.c IS NOT DISTINCT FROM r.c AND q.s IS NOT DISTINCT FROM r.s AND q.t2 AND NOT q.t1), 0)
         WHEN NOT t1 THEN r.amt / NULLIF((SELECT q.amt FROM r q WHERE q.c IS NOT DISTINCT FROM r.c AND q.t1 AND NOT q.gt), 0)
         WHEN NOT gt THEN r.amt / NULLIF((SELECT q.amt FROM r q WHERE q.gt), 0)
         ELSE 1 END AS share
  FROM r)
SELECT c, s, pr, gt, t1, t2, amt, lvl, share FROM o
ORDER BY gt DESC, c NULLS FIRST, t1 DESC, s NULLS FIRST, t2 DESC, pr NULLS FIRST
