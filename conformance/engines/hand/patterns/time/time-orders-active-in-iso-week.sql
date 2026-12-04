-- ISO year 2024, weeks 1 to 13: orders placed in the week, and orders whose order-to-delivery span
-- overlaps the week.
WITH w AS (SELECT "ISO Week" AS wk, min("Date") AS lo, max("Date") AS hi FROM "Date"
           WHERE "ISO Year" = 2024 AND "ISO Week" <= 13 GROUP BY 1),
g AS (SELECT w.wk,
  (SELECT nullif(count(DISTINCT s."Order Number"), 0) FROM Sales s WHERE s."Order Date" BETWEEN w.lo AND w.hi) AS placed,
  (SELECT nullif(count(DISTINCT s."Order Number"), 0) FROM Sales s WHERE s."Order Date" <= w.hi AND s."Delivery Date" >= w.lo) AS active
  FROM w)
SELECT * FROM g WHERE placed IS NOT NULL OR active IS NOT NULL ORDER BY wk
