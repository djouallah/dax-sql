WITH u AS (SELECT 'caller@oracle.invalid' AS me)
SELECT length(me) > 0,
       (SELECT COUNT(*) FROM "Store" WHERE "Owner UPN" = me),
       (SELECT COUNT(*) FROM "Access" WHERE "UPN" = me),
       true
FROM u
