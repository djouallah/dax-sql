-- TOPN(5, ADDCOLUMNS(VALUES('Store'[Store]), CALCULATE(SWITCH(TRUE(), [Sales YoY %] > 0,
-- SUM(Discount), [Sales YTD] < 10, SUM(Target), [Total Weight]), DATESBETWEEN('Date'[Date],
-- 2023-12-22, 2023-06-17))), m0 DESC, Store ASC). Per store (and the Store blank row: sales and
-- targets of no known store) under the dates of the period (none when it starts after it ends).
WITH dd AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN DATE '2023-12-22' AND DATE '2023-06-17'),
py AS (SELECT "Date" FROM "Date" WHERE "Date" + INTERVAL 1 YEAR IN (SELECT "Date" FROM dd)),
ytd AS (SELECT "Date" FROM "Date" WHERE "Date" <= (SELECT MAX("Date") FROM dd) AND year("Date") = (SELECT year(MAX("Date")) FROM dd)),
stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
s AS (
  SELECT st.Store, x."Order Date" AS dt, x.Quantity * x."Unit Price" AS amt, x.Discount,
    x.Quantity * p.Weight AS w
  FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey LEFT JOIN Product p ON p.ProductKey = x.ProductKey
),
t AS (SELECT st.Store, x."Date" AS dt, x.Target FROM Target x LEFT JOIN Store st ON st.StoreKey = x.StoreKey),
b AS (
  SELECT k.Store,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.dt IN (SELECT "Date" FROM dd)) AS cur,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.dt IN (SELECT "Date" FROM py)) AS prev,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.dt IN (SELECT "Date" FROM ytd)) AS ytd_amt,
    (SELECT SUM(Discount) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.dt IN (SELECT "Date" FROM dd)) AS disc,
    (SELECT SUM(COALESCE(w, 0)) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.dt IN (SELECT "Date" FROM dd)) AS weight,
    (SELECT SUM(Target) FROM t WHERE t.Store IS NOT DISTINCT FROM k.Store AND t.dt IN (SELECT "Date" FROM dd)) AS tgt
  FROM stores k
),
m AS (
  SELECT Store,
    CASE
      WHEN COALESCE(CASE WHEN prev IS NOT NULL AND prev <> 0 THEN (COALESCE(cur, 0) - prev) / prev END, 0) > 0 THEN disc
      WHEN COALESCE(ytd_amt, 0) < 10 THEN tgt
      ELSE weight END AS m0
  FROM b
)
SELECT Store, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Store ASC NULLS FIRST) AS r FROM m) WHERE r <= 5
