-- PREVIOUSMONTH / PREVIOUSQUARTER / PREVIOUSYEAR of the Gregorian calendar: the previous period in the calendar
-- table's sequence of periods (by month here), its whole sales. Date is on the one side of
-- Sales Date: its blank row is a period too, the first of each sequence.
WITH dd AS (SELECT "Date", "Year", "Quarter", "Month" FROM "Date" UNION ALL SELECT NULL, NULL, NULL, NULL),
d AS (
  SELECT *, dense_rank() OVER (ORDER BY "Month" NULLS FIRST) AS mi, dense_rank() OVER (ORDER BY "Quarter" NULLS FIRST) AS qi,
         dense_rank() OVER (ORDER BY "Year" NULLS FIRST) AS yi
  FROM dd),
s AS (SELECT d.mi, d.qi, d.yi, sum(Amount) AS amt FROM Sales JOIN d ON Sales."Date" = d."Date" GROUP BY ALL),
m AS (SELECT DISTINCT "Month", mi, qi, yi FROM d),
r AS (
  SELECT m."Month",
    (SELECT sum(amt) FROM s WHERE s.mi = m.mi) AS a,
    (SELECT sum(amt) FROM s WHERE s.mi = m.mi - 1) AS nm,
    (SELECT sum(amt) FROM s WHERE s.qi = m.qi - 1) AS nq,
    (SELECT sum(amt) FROM s WHERE s.yi = m.yi - 1) AS ny
  FROM m)
SELECT * FROM r WHERE COALESCE(a, nm, nq, ny) IS NOT NULL
ORDER BY "Month" NULLS FIRST
