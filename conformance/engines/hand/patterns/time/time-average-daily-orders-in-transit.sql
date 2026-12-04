-- For each day of 2023: distinct orders ordered on or before it and delivered after it (blank when
-- none, which AVERAGEX skips), averaged by month.
WITH days AS (SELECT "Date", "Year Month" FROM "Date" WHERE "Year" = 2023),
t AS (
  SELECT d."Date", d."Year Month",
         (SELECT NULLIF(COUNT(DISTINCT s."Order Number"), 0) FROM "Sales" s
          WHERE s."Order Date" <= d."Date" AND s."Delivery Date" > d."Date") AS n
  FROM days d)
SELECT "Year Month", AVG(n) FROM t GROUP BY "Year Month"
HAVING AVG(n) IS NOT NULL
ORDER BY "Year Month"
