-- 2023, per YearMonth: sales; the previous month's sales; running sales from the first month; the
-- average of the sales of the month and the two before (blank months left out), all over 2023's months.
WITH m AS (
  SELECT d.YearMonth AS ym, SUM(s.Quantity * s."Net Price") AS amt
  FROM "Date" d LEFT JOIN Sales s ON s."Order Date" = d."Date" WHERE d."Year" = 2023 GROUP BY 1
), w AS (
  SELECT ym, amt, lag(amt) OVER o AS prev, SUM(amt) OVER (o ROWS UNBOUNDED PRECEDING) AS run,
         AVG(amt) OVER (o ROWS 2 PRECEDING) AS mavg
  FROM m WINDOW o AS (ORDER BY ym)
)
SELECT ym, amt, prev, run, mavg FROM w
WHERE amt IS NOT NULL OR prev IS NOT NULL OR run IS NOT NULL OR mavg IS NOT NULL ORDER BY ym
