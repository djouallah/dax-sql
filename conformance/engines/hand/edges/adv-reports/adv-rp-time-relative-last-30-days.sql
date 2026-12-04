-- each day from 2024-12-02 to 2024-12-31 (by its Day Of Year): its sales, the sales from
-- January 1 of its year up to it (YTD), and the sales of the same date a year back (PY)
WITH daily AS (
  SELECT "Order Date" AS dt, SUM(Quantity * "Unit Price") AS amt FROM Sales GROUP BY "Order Date"
), days AS (
  SELECT "Date" AS dt, "Day Of Year" AS doy FROM "Date"
  WHERE "Date" >= DATE '2024-12-02' AND "Date" < DATE '2025-01-01'
), r AS (
  SELECT d.doy,
    (SELECT SUM(amt) FROM daily WHERE dt = d.dt) AS amt,
    (SELECT SUM(amt) FROM daily WHERE dt >= make_date(year(d.dt), 1, 1) AND dt <= d.dt
       AND dt IN (SELECT "Date" FROM "Date")) AS ytd,
    (SELECT SUM(amt) FROM daily WHERE dt = d.dt - INTERVAL 1 YEAR) AS py
  FROM days AS d
)
SELECT doy, amt, ytd, py FROM r
WHERE amt IS NOT NULL OR ytd IS NOT NULL OR py IS NOT NULL
ORDER BY doy
