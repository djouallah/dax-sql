WITH u AS (SELECT 'caller@oracle.invalid' AS me),
st AS (SELECT "Store".* FROM "Store", u WHERE "Owner UPN" = me OR "Owner UPN" = '*')
SELECT st."Store", SUM(x."Amount") FROM st JOIN "Sales" x USING ("StoreKey") GROUP BY ALL ORDER BY 1
