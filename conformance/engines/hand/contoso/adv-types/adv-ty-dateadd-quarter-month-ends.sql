-- DATEADD by a quarter (3 months) from ranges of month ends.
WITH
sel_a AS (SELECT "Date" AS d FROM "Date" WHERE "Date" BETWEEN DATE '2024-05-29' AND DATE '2024-05-31'),
res_a AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (-3) MONTH AS DATE) FROM sel_a
    UNION
    SELECT CAST(g AS DATE) FROM sel_a, generate_series(CAST(d + INTERVAL (-3) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (-3) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
,
sel_b AS (SELECT "Date" AS d FROM "Date" WHERE "Date" BETWEEN DATE '2024-11-29' AND DATE '2024-11-30'),
res_b AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (-3) MONTH AS DATE) FROM sel_b
    UNION
    SELECT CAST(g AS DATE) FROM sel_b, generate_series(CAST(d + INTERVAL (-3) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (-3) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
,
sel_c AS (SELECT "Date" AS d FROM "Date" WHERE "Date" BETWEEN DATE '2024-08-30' AND DATE '2024-08-31'),
res_c AS (
  SELECT DISTINCT "Date" AS d FROM "Date" WHERE "Date" IN (
    SELECT CAST(d + INTERVAL (3) MONTH AS DATE) FROM sel_c
    UNION
    SELECT CAST(g AS DATE) FROM sel_c, generate_series(CAST(d + INTERVAL (3) MONTH AS TIMESTAMP), CAST(last_day(d + INTERVAL (3) MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
    WHERE d = last_day(d)))
SELECT (SELECT string_agg(strftime(d, '%m-%d'), ',' ORDER BY d) FROM res_a), (SELECT string_agg(strftime(d, '%m-%d'), ',' ORDER BY d) FROM res_b), (SELECT string_agg(strftime(d, '%m-%d'), ',' ORDER BY d) FROM res_c)
