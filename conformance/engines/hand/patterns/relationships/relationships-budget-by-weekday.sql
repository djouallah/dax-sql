-- 2024 by weekday: each weekday's days reach every month of 2024 through YearMonth, so each sees
-- the year's whole budget; and its sales.
WITH days AS (SELECT * FROM "Date" WHERE "Year" = 2024),
     budget AS (
  SELECT dn."Day Name", SUM(b.Budget) AS b
  FROM (SELECT DISTINCT "Day Name", YearMonth FROM days) dn JOIN Budget b ON b.YearMonth = dn.YearMonth
  GROUP BY ALL),
     sales AS (
  SELECT d."Day Name", SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN days d ON d."Date" = s."Order Date" GROUP BY ALL)
SELECT n."Day Name", b.b, s.amt
FROM (SELECT DISTINCT "Day Name" FROM days) n
LEFT JOIN budget b USING ("Day Name") LEFT JOIN sales s USING ("Day Name")
WHERE b.b IS NOT NULL OR s.amt IS NOT NULL
