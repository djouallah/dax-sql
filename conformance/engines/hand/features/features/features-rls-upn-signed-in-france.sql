WITH u AS (SELECT 'caller@oracle.invalid' AS me),
st AS (SELECT "Store".* FROM "Store", u WHERE length(me) > 0 AND "Country" = 'France'),
r AS (SELECT st."City", grouping(st."City") = 1 AS tot, SUM(x."Amount") AS sales, SUM(x."Quantity") AS qty
      FROM st JOIN "Sales" x USING ("StoreKey") GROUP BY ROLLUP (st."City"))
SELECT "City", tot, sales, qty FROM r ORDER BY tot DESC, "City"
