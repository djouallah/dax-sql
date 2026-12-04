-- October 2024, the year ending June 30: the last date in the table of that fiscal year.
WITH l AS (SELECT max(CAST("Date" AS DATE)) AS hi FROM "Date" WHERE Year = 2024 AND Month = 10),
fy AS (SELECT CASE WHEN month(hi) > 6 THEN make_date(year(hi) + 1, 6, 30) ELSE make_date(year(hi), 6, 30) END AS e FROM l)
SELECT max(CAST(d."Date" AS DATE)) FROM "Date" d, fy WHERE CAST(d."Date" AS DATE) BETWEEN CAST(fy.e - INTERVAL 1 YEAR AS DATE) + 1 AND fy.e
