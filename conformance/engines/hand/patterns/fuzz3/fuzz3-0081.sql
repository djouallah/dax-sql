-- PARALLELPERIOD(-1, YEAR) of a day name's dates: the whole years before, every weekday (Date is
-- the date table); the blank day name has no dates and is dropped. TOPN 4 keeps the ties.
WITH dn AS (SELECT "Day Name", min("Date") AS lo, max("Date") AS hi FROM "Date" GROUP BY ALL)
SELECT dn."Day Name",
  (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
   WHERE d.Year BETWEEN year(dn.lo) - 1 AND year(dn.hi) - 1) AS m0
FROM dn
WHERE m0 IS NOT NULL
QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
