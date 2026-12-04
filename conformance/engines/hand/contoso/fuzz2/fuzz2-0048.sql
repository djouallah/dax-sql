-- Per year (with the blank row): names whose largest amount in an empty date range is over 1
-- (none, blank) doubled, plus the cities' dense rank of the product count (all the same) doubled,
-- plus the year's returns to date.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
v1 AS (SELECT nullif(count(*), 0) AS v FROM (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL) n
       WHERE (SELECT max(Amount) FROM Sales WHERE OrderDate BETWEEN DATE '2024-06-13' AND DATE '2024-04-03') > 1),
pc AS (SELECT count(*) AS v FROM Product),
v2 AS (SELECT 1 + (SELECT count(*) FROM (SELECT DISTINCT pc.v FROM (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL) c, pc) x
                   WHERE x.v > pc.v) AS v FROM pc)
SELECT y."Year",
       coalesce(v1.v * 2, 0) + v2.v * 2 +
       coalesce((SELECT nullif(count(*), 0) FROM Returns r
                 WHERE year(r."Date") = y."Year"
                   AND r."Date" <= (SELECT max("Date") FROM "Date" WHERE "Year" = y."Year")), 0)
FROM y, v1, v2
