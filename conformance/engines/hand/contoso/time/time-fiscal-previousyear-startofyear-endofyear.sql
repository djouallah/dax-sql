-- March 2024, years ending June 30: the previous fiscal year's days in the table and their sales,
-- the current fiscal year's first and last days in the table.
WITH l AS (SELECT max(CAST("Date" AS DATE)) AS hi FROM "Date" WHERE Year = 2024 AND Month = 3),
fy AS (SELECT CASE WHEN month(hi) > 6 THEN make_date(year(hi) + 1, 6, 30) ELSE make_date(year(hi), 6, 30) END AS e FROM l),
py AS (SELECT CAST(d."Date" AS DATE) AS d FROM "Date" d, fy
       WHERE CAST(d."Date" AS DATE) BETWEEN CAST(fy.e - INTERVAL 2 YEAR AS DATE) + 1 AND CAST(fy.e - INTERVAL 1 YEAR AS DATE)),
cy AS (SELECT CAST(d."Date" AS DATE) AS d FROM "Date" d, fy
       WHERE CAST(d."Date" AS DATE) BETWEEN CAST(fy.e - INTERVAL 1 YEAR AS DATE) + 1 AND fy.e)
SELECT (SELECT nullif(count(*), 0) FROM py),
       (SELECT sum(Amount) FROM Sales WHERE CAST(OrderDate AS DATE) IN (SELECT d FROM py)),
       (SELECT min(d) FROM cy), (SELECT max(d) FROM cy)
