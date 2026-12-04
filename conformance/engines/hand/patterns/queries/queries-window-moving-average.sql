-- The months of 2023's second and third quarters: sales, and the average of the nonblank sales of
-- the month and the two before it among those months.
WITH m AS (SELECT DISTINCT YearMonth FROM "Date" WHERE Year = 2023 AND Quarter IN (2, 3)),
s AS (SELECT d.YearMonth, sum(s.Quantity * s."Net Price") AS amt FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
  WHERE d.Year = 2023 AND d.Quarter IN (2, 3) GROUP BY 1),
x AS (SELECT m.YearMonth, s.amt, avg(s.amt) OVER (ORDER BY m.YearMonth ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS ma
  FROM m LEFT JOIN s USING (YearMonth))
SELECT * FROM x WHERE amt IS NOT NULL OR ma IS NOT NULL ORDER BY YearMonth
