-- CALCULATETABLE(SUMMARIZECOLUMNS(Quarter, Store, m0, m1), PARALLELPERIOD('Date'[Date], -1, QUARTER)).
-- The period: every date moved back a quarter, whole quarters, within the calendar.
-- m1: not ISINSCOPE(Segment), so RANKX(ALL(Store), IF(ISINSCOPE(Store), COUNTROWS('Customer'), ..)):
--   Store is in scope and COUNTROWS has no context transition, every store ties: 1. Never blank, so
--   every quarter of the period and every store (and the Store blank row) is a row.
-- m0: the colors (and the blank color: no color or no known product) whose Sales YTD > 100: sales of
--   the store from January 1 to the last date of the quarter in the period (its last year).
WITH per AS (
  SELECT "Date", Quarter FROM "Date"
  WHERE "Date" >= date_trunc('quarter', (SELECT MIN("Date") FROM "Date")) - INTERVAL 3 MONTH
    AND "Date" < date_trunc('quarter', (SELECT MAX("Date") FROM "Date"))
),
q AS (SELECT Quarter, MAX("Date") AS last FROM per GROUP BY Quarter),
stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (
  SELECT st.Store, p.Color, x."Order Date" AS dt, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey LEFT JOIN Product p ON p.ProductKey = x.ProductKey
),
m AS (
  SELECT q.Quarter, k.Store,
    (SELECT NULLIF(COUNT(*), 0) FROM colors c
      WHERE COALESCE((SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.Color IS NOT DISTINCT FROM c.Color
                        AND s.dt BETWEEN make_date(year(q.last), 1, 1) AND q.last), 0) > 100) AS m0,
    1 AS m1
  FROM q CROSS JOIN stores k
)
SELECT * FROM m
