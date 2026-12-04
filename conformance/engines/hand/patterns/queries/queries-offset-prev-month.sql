-- 2024's months: sales, and the previous month's sales on the visual's axis (ALLSELECTED months
-- of 2024), blank on its first month.
WITH m AS (SELECT DISTINCT YearMonth FROM "Date" WHERE Year = 2024),
s AS (
  SELECT d.YearMonth, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Year = 2024 GROUP BY 1),
x AS (SELECT m.YearMonth, s.amt, lag(s.amt) OVER (ORDER BY m.YearMonth) AS prev FROM m LEFT JOIN s USING (YearMonth))
SELECT * FROM x WHERE amt IS NOT NULL OR prev IS NOT NULL ORDER BY YearMonth
