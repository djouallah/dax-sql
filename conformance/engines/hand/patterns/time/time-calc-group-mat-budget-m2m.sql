-- Budget by month of 2024 and its MAT: the dates of the year ending on the month's last day, which
-- reach Budget through their YearMonth values.
WITH m AS (SELECT "Year Month", MAX("Date") AS hi, MAX("YearMonth") AS ym FROM "Date" WHERE "Year" = 2024 GROUP BY "Year Month")
SELECT m."Year Month",
  (SELECT SUM("Budget") FROM "Budget" b WHERE b."YearMonth" = m.ym) AS budget,
  (SELECT SUM("Budget") FROM "Budget" b WHERE b."YearMonth" IN
     (SELECT d."YearMonth" FROM "Date" d WHERE d."Date" > m.hi - INTERVAL 1 YEAR AND d."Date" <= m.hi)) AS mat
FROM m
WHERE budget IS NOT NULL OR mat IS NOT NULL
ORDER BY m."Year Month"
