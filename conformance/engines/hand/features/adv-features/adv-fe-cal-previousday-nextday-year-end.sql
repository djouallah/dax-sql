-- PREVIOUSDAY / NEXTDAY of the Gregorian calendar by date: the date before / after in the calendar
-- table's sequence of dates (Date's blank row first), and the sales on the previous one, for each
-- date from 30 March 2024 to 2 January 2025.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Date" NULLS FIRST) AS di
           FROM (SELECT "Date" FROM "Date" UNION ALL SELECT NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
r AS (
  SELECT x."Date",
    (SELECT "Date" FROM d WHERE d.di = x.di - 1) AS prev,
    (SELECT "Date" FROM d WHERE d.di = x.di + 1) AS next,
    (SELECT amt FROM a JOIN d USING ("Date") WHERE d.di = x.di - 1) AS prev_sales
  FROM d x WHERE x."Date" BETWEEN DATE '2024-03-30' AND DATE '2025-01-02')
SELECT * FROM r WHERE prev IS NOT NULL OR next IS NOT NULL OR prev_sales IS NOT NULL ORDER BY "Date"
