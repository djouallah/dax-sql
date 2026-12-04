-- DATEADD('Date'[Date], 1.7, MONTH) of 2024-01-15: the interval rounded to a whole number of months (half away from zero).
WITH
sel_a AS (SELECT "Date" AS d FROM "Date" WHERE "Date" = DATE '2024-01-15'),
res_a AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (round(1.7)::INT) MONTH AS DATE) FROM sel_a
    UNION
    SELECT CAST(g AS DATE) FROM sel_a, generate_series(CAST(d + INTERVAL (round(1.7)::INT) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (trunc(1.7)::INT) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
SELECT (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM res_a), (SELECT min(d) FROM res_a)
