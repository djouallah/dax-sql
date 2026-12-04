-- 2023's sales per quarter and month with the running total within the quarter.
WITH t AS (
  SELECT d.Quarter, d.YearMonth, sum(sa.Quantity * sa."Net Price") AS s
  FROM "Date" d LEFT JOIN Sales sa ON sa."Order Date" = d.Date
  WHERE d.Year = 2023 GROUP BY d.Quarter, d.YearMonth)
SELECT Quarter, YearMonth, s, sum(s) OVER (PARTITION BY Quarter ORDER BY YearMonth ROWS UNBOUNDED PRECEDING) AS qtd
FROM t WHERE s IS NOT NULL ORDER BY YearMonth
