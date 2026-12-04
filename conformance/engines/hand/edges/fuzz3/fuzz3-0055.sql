-- per store (and Store's blank row: sales of unmatched store keys). The inner DATESINPERIOD (12 months
-- back from 2023-10-17, over every date) replaces the outer PARALLELPERIOD filter on the date; on the
-- ship date relationship. TOPN(3) by m0 DESC (blank last), then Store ASC (blank first).
WITH p AS (
  SELECT "Date" AS d FROM "Date"
  WHERE "Date" > DATE '2023-10-17' - INTERVAL 12 MONTH AND "Date" <= DATE '2023-10-17'
),
sto AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
v AS (
  SELECT sto.Store,
    (SELECT sum(s.Discount) FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
     WHERE st.Store IS NOT DISTINCT FROM sto.Store AND s."Ship Date" IN (SELECT d FROM p)) AS m0
  FROM sto
)
SELECT Store, m0 FROM v
QUALIFY rank() OVER (ORDER BY coalesce(m0, 0) DESC, Store ASC NULLS FIRST) <= 3
