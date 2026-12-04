-- DATEADD(Sales[OrderDate], 1, MONTH) under Sales[OrderDate] = 2023-02-20. The selected order dates
-- (a run of the column's values) are moved as a range from their first to their last: an end that
-- is the first (last) day of its month within the column's days (its first value to its last) moves
-- to the first (last) day of the month a month on, any other end moves a month on (clamped at the
-- month's end); the result is the column's values (all of them) within the moved range.
WITH col AS (SELECT DISTINCT "OrderDate"::DATE AS d FROM Sales),
cal AS (SELECT min(d) AS cmin, max(d) AS cmax FROM col),
sel AS (SELECT DISTINCT s."OrderDate"::DATE AS d FROM Sales s WHERE s."OrderDate"::DATE = DATE '2023-02-20'),
r AS (SELECT min(d) AS lo, max(d) AS hi FROM sel),
m AS (SELECT CASE WHEN lo = greatest(date_trunc('month', lo)::DATE, cmin) THEN date_trunc('month', lo + INTERVAL 1 MONTH)::DATE
                  ELSE (lo + INTERVAL 1 MONTH)::DATE END AS a,
             CASE WHEN hi = least(last_day(hi), cmax) THEN last_day(hi + INTERVAL 1 MONTH)
                  ELSE (hi + INTERVAL 1 MONTH)::DATE END AS b
      FROM r, cal),
moved AS (SELECT d FROM col, m WHERE d BETWEEN a AND b)
SELECT (SELECT string_agg(strftime(d, '%Y-%m-%d'), ',' ORDER BY d) FROM moved)
