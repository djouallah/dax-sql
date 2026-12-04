-- DATEADD a year (12 months) over February 2023, February 2024 and 2023-02-20..28.
WITH
sel_a AS (SELECT "Date" AS d FROM "Date" WHERE "Year" = 2023 AND "Month" = 2),
res_a AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (12) MONTH AS DATE) FROM sel_a
    UNION
    SELECT CAST(g AS DATE) FROM sel_a, generate_series(CAST(d + INTERVAL (12) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (12) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
,
sel_b AS (SELECT "Date" AS d FROM "Date" WHERE "Year" = 2024 AND "Month" = 2),
res_b AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (-12) MONTH AS DATE) FROM sel_b
    UNION
    SELECT CAST(g AS DATE) FROM sel_b, generate_series(CAST(d + INTERVAL (-12) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (-12) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
,
sel_c AS (SELECT "Date" AS d FROM "Date" WHERE "Date" BETWEEN DATE '2023-02-20' AND DATE '2023-02-28'),
res_c AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (12) MONTH AS DATE) FROM sel_c
    UNION
    SELECT CAST(g AS DATE) FROM sel_c, generate_series(CAST(d + INTERVAL (12) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (12) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
SELECT (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM res_a), (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM res_b), (SELECT CASE WHEN count(*) > 0 THEN count(*) END FROM res_c), (SELECT max(d) FROM res_c)
