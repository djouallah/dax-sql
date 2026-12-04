-- ISO weeks of 2024 Q1: the budget of every month a week touches (many-to-many on YearMonth), the
-- budget allocated by the week's share of each month's days, and the week's sales.
-- (DIVIDE of a decimal budget is a decimal: each month's share to 4 places)
WITH days AS (SELECT * FROM "Date" WHERE "Year" = 2024 AND Quarter = 1),
     bm AS (SELECT YearMonth, SUM(Budget) AS b FROM Budget GROUP BY YearMonth),
     dim AS (SELECT YearMonth, COUNT(*) AS n FROM "Date" GROUP BY YearMonth),
     wk AS (SELECT DISTINCT "ISO Year", "ISO Week" FROM days),
     wm AS (
  SELECT "ISO Year", "ISO Week", YearMonth, COUNT(*) AS sel FROM days GROUP BY ALL),
     budget AS (
  SELECT wm."ISO Year", wm."ISO Week", SUM(bm.b) AS b,
         SUM(ROUND(CAST(bm.b AS DOUBLE) * wm.sel / dim.n, 4)) AS alloc
  FROM wm JOIN bm ON bm.YearMonth = wm.YearMonth JOIN dim ON dim.YearMonth = wm.YearMonth
  GROUP BY ALL),
     sales AS (
  SELECT d."ISO Year", d."ISO Week", SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN days d ON d."Date" = s."Order Date" GROUP BY ALL)
SELECT wk."ISO Year", wk."ISO Week", b.b, b.alloc, s.amt
FROM wk LEFT JOIN budget b USING ("ISO Year", "ISO Week") LEFT JOIN sales s USING ("ISO Year", "ISO Week")
WHERE b.b IS NOT NULL OR s.amt IS NOT NULL
ORDER BY 1, 2
