WITH u AS (SELECT 'caller@oracle.invalid' AS me),
acc AS (SELECT a.* FROM "Access" a, u WHERE a."UPN" = me OR a."UPN" = 'everyone'),
st AS (SELECT * FROM "Store" WHERE "Country" IN (SELECT "Country" FROM acc))
SELECT (SELECT string_agg("Store", ',' ORDER BY "Store") FROM (SELECT DISTINCT "Store" FROM st)),
       (SELECT COUNT(*) FROM acc),
       (SELECT SUM("Amount") FROM "Sales" WHERE "StoreKey" IN (SELECT "StoreKey" FROM st))
