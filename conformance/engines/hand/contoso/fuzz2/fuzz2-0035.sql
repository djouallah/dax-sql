-- Per year (blank row included): the quarters there with the year (the blank year's only its blank
-- quarter); the largest amount is not blank, so the smallest of their order counts (across all years).
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
yq AS (SELECT DISTINCT "Year", Quarter FROM "Date" UNION ALL SELECT NULL, NULL),
v AS (SELECT q."Year", CASE WHEN (SELECT max(Amount) FROM Sales) IS NULL THEN 0
       ELSE (SELECT NULLIF(count(*), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Quarter = q.Quarter) END AS x FROM yq q)
SELECT y."Year", (SELECT min(x) FROM v WHERE v."Year" IS NOT DISTINCT FROM y."Year") FROM years y
