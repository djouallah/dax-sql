WITH u AS (SELECT 'caller@oracle.invalid' AS me),
st AS (SELECT "Store".* FROM "Store", u
       WHERE ("Owner UPN" = me OR "Owner UPN" = '*') OR (length(me) > 0 AND "Country" = 'France'))
SELECT st."Country", st."Store", SUM(x."Amount") FROM st JOIN "Sales" x USING ("StoreKey") GROUP BY ALL ORDER BY 1, 2
