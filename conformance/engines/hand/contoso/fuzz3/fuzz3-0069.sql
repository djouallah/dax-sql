-- Product does not reach Date: per color (blank row included) the years of PARALLELPERIOD(-4 months) of all dates.
WITH pp AS (SELECT "Date", "Year" FROM "Date" WHERE "Date" BETWEEN (SELECT date_trunc('month', min("Date")) - INTERVAL 4 MONTH FROM "Date")
                                    AND (SELECT date_trunc('month', max("Date")) - INTERVAL 3 MONTH - INTERVAL 1 DAY FROM "Date")),
r AS (SELECT c.Color, (SELECT NULLIF(count(DISTINCT "Year"), 0) FROM pp) AS m0 FROM (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL) c)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 3
