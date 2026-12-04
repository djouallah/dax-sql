-- DATEADD a month back from 2024-03-31, 2024-05-31, 2024-07-30: each date clamped to its target month; a month end reaches its target's end.
WITH
sel_a AS (SELECT "Date" AS d FROM "Date" WHERE "Date" IN (DATE '2024-03-31', DATE '2024-05-31', DATE '2024-07-30')),
res_a AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (-1) MONTH AS DATE) FROM sel_a
    UNION
    SELECT CAST(g AS DATE) FROM sel_a, generate_series(CAST(d + INTERVAL (-1) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (-1) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
SELECT (SELECT string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM res_a)
