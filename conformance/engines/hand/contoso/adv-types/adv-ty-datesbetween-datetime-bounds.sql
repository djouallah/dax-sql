-- DATESBETWEEN with time-of-day bounds: the bounds are taken as their dates.
WITH r AS (SELECT "Date" AS d FROM "Date" WHERE "Date" BETWEEN CAST(TIMESTAMP '2024-01-01 12:00:00' AS DATE) AND CAST(TIMESTAMP '2024-01-03 06:00:00' AS DATE))
SELECT nullif(count(*), 0), min(d) FROM r
