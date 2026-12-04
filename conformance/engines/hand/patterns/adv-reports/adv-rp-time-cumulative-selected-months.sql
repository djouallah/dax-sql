-- Months 2023-10 to 2024-03: per month, sales of all dates up to the month's end (twice: a filter on
-- Date[Date], the column of the Date table's relationship, drops the month selection, ALLSELECTED
-- or not), sales of the selected months up to the month's end (a window over the months), and the
-- distinct customers of all dates up to the month's end.
WITH sel AS (
  SELECT "Year Month" AS ym, MIN("Date") AS lo, MAX("Date") AS hi FROM "Date"
  WHERE "Year Month" IN ('2023-10', '2023-11', '2023-12', '2024-01', '2024-02', '2024-03') GROUP BY 1
), s AS (SELECT "Order Date" AS d, CustomerKey AS ck, Quantity * "Net Price" AS amt FROM Sales),
core AS (
  SELECT sel.ym,
    (SELECT SUM(amt) FROM s WHERE s.d <= sel.hi) AS all_d,
    (SELECT SUM(amt) FROM s JOIN sel x ON s.d BETWEEN x.lo AND x.hi WHERE x.ym <= sel.ym) AS win,
    (SELECT CASE WHEN COUNT(*) > 0 THEN COUNT(DISTINCT ck) END FROM s WHERE s.d <= sel.hi) AS cust
  FROM sel
)
SELECT ym, all_d, all_d, win, cust FROM core
WHERE all_d IS NOT NULL OR win IS NOT NULL OR cust IS NOT NULL ORDER BY ym
