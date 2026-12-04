-- Dates from 2023-11-15 to 2024-01-31, by month: the sales of those days, and the budget of each month
-- (Budget meets Date on the month: a month with any selected day brings its whole budget).
WITH d AS (SELECT * FROM "Date" WHERE Date >= DATE '2023-11-15' AND Date < DATE '2024-02-01'),
g AS (
  SELECT ym.YearMonth,
    (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN d ON d.Date = s."Order Date" WHERE d.YearMonth = ym.YearMonth) AS sales,
    (SELECT sum(Budget) FROM Budget b WHERE b.YearMonth = ym.YearMonth) AS budget
  FROM (SELECT DISTINCT YearMonth FROM d) ym)
SELECT * FROM g WHERE sales IS NOT NULL OR budget IS NOT NULL
ORDER BY YearMonth
