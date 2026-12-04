-- a blank owner compares as '' with the caller's name: different, so it passes
WITH u AS (SELECT 'caller@oracle.invalid' AS me)
SELECT "Store", "Owner UPN" FROM "Store", u WHERE COALESCE("Owner UPN", '') <> me
ORDER BY "Store"
