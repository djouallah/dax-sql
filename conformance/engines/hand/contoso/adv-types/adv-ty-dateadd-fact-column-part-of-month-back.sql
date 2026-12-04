-- DATEADD(Sales[OrderDate], -1, MONTH) under Sales[OrderDate] = 2024-02-14: each selected date a
-- month back (clamped to the month's end; a month-end date reaches to the end of its target month),
-- kept where the column has it.
WITH sel AS (SELECT DISTINCT OrderDate AS d FROM Sales WHERE OrderDate = DATE '2024-02-14'),
shifted AS (
  SELECT CAST(d - INTERVAL 1 MONTH AS DATE) AS s FROM sel
  UNION
  SELECT CAST(g AS DATE) FROM sel, generate_series(CAST(d - INTERVAL 1 MONTH AS TIMESTAMP), CAST(last_day(d - INTERVAL 1 MONTH) AS TIMESTAMP), INTERVAL 1 DAY) t(g)
  WHERE d = last_day(d)),
res AS (SELECT DISTINCT OrderDate AS d FROM Sales WHERE OrderDate IN (SELECT s FROM shifted))
SELECT (SELECT string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM res)
