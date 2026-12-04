-- ORDER BY a text column sorts by its text (the blank last descending); START AT "Thursday" descending keeps <= it
WITH d AS (SELECT DISTINCT "Day Name" AS n FROM (SELECT "Day Name" FROM "Date" UNION ALL SELECT NULL))
SELECT n FROM d WHERE n IS NULL OR lower(n) <= lower('Thursday') ORDER BY n IS NULL, lower(n) DESC;
WITH c AS (SELECT DISTINCT Color FROM (SELECT Color FROM Product UNION ALL SELECT NULL))
SELECT Color FROM c ORDER BY Color IS NULL, lower(Color) DESC
