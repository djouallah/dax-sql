-- the caller (the Oracle's identity) is no store's owner: any name that is not in the data
WITH u AS (SELECT 'caller@oracle.invalid' AS me),
st AS (SELECT * FROM "Store", u WHERE "Owner UPN" = me OR "Owner UPN" = '*'),
r AS (SELECT st."Store", grouping(st."Store") = 1 AS tot, SUM(x."Amount") AS sales
      FROM st JOIN "Sales" x USING ("StoreKey") GROUP BY ROLLUP (st."Store"))
SELECT "Store", tot, sales, sales FROM r WHERE sales IS NOT NULL
ORDER BY tot DESC, "Store"
