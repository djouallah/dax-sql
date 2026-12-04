-- By fiscal year (year end 6/30): its budget, the previous and next fiscal year's budgets (the dates
-- of those years that the Date table has, carried to Budget by YearMonth), and next year's sales.
WITH fy AS (SELECT DISTINCT "Fiscal Year" FROM "Date"),
     bud AS (
  SELECT y."Fiscal Year", SUM(b.Budget) AS b
  FROM (SELECT DISTINCT "Fiscal Year", YearMonth FROM "Date") y JOIN Budget b ON b.YearMonth = y.YearMonth
  GROUP BY ALL),
     sales AS (
  SELECT d."Fiscal Year", SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL)
SELECT fy."Fiscal Year", b0.b, bp.b, bn.b, sn.amt
FROM fy LEFT JOIN bud b0 ON b0."Fiscal Year" = fy."Fiscal Year"
LEFT JOIN bud bp ON bp."Fiscal Year" = fy."Fiscal Year" - 1
LEFT JOIN bud bn ON bn."Fiscal Year" = fy."Fiscal Year" + 1
LEFT JOIN sales sn ON sn."Fiscal Year" = fy."Fiscal Year" + 1
WHERE b0.b IS NOT NULL OR bp.b IS NOT NULL OR bn.b IS NOT NULL OR sn.amt IS NOT NULL
ORDER BY fy."Fiscal Year"
