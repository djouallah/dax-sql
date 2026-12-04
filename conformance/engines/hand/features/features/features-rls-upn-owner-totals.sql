WITH u AS (SELECT 'caller@oracle.invalid' AS me),
st AS (SELECT "Store".* FROM "Store", u WHERE "Owner UPN" = me OR "Owner UPN" = '*'),
s AS (SELECT x.* FROM "Sales" x WHERE "StoreKey" IN (SELECT "StoreKey" FROM st))
SELECT (SELECT COUNT(*) FROM st), (SELECT COUNT(*) FROM st), (SELECT SUM("Amount") FROM s), (SELECT SUM("Amount") FROM s), (SELECT COUNT(*) FROM s)
