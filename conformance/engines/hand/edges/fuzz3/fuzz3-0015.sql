-- ADDCOLUMNS(VALUES('Store'[Store]), MAX(MAX(A, B), C)), per store (and the Store blank row: sales
-- and targets of no known store):
-- A: COALESCE([Total Quantity], 0).
-- B: Sales vs Target with Weekend = INDEX(2, ALL(Weekend), ORDERBY(Weekend, DESC)) (TRUE, FALSE,
--    then blank: FALSE).
-- C: SWITCH(TRUE(), COUNTROWS(FILTER(VALUES(Format), ...)) > 1000: never, there are not that many
--    formats; SUMX(SUMMARIZE('Sales', Country), MAX(Target)) < 100 (MAX without context
--    transition: the store's largest target, times its sales' countries; blank with no sales):
--    [Quantity Or Zero]; else the product names whose quantity > 100).
WITH stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
wk AS (SELECT Weekend FROM (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL) ORDER BY Weekend DESC NULLS LAST LIMIT 1 OFFSET 1),
nfmt AS (SELECT COUNT(*) AS n FROM (SELECT DISTINCT Format FROM StoreProfile UNION SELECT NULL)),
s AS (
  SELECT st.Store, co.Country, p.Product, d.Weekend, x.Quantity, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Store st ON st.StoreKey = x.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
t AS (
  SELECT st.Store, d.Weekend, x.Target FROM Target x LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN "Date" d ON d."Date" = x."Date"
),
b AS (
  SELECT k.Store,
    COALESCE((SELECT SUM(Quantity) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store), 0) AS a,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store AND s.Weekend IS NOT DISTINCT FROM (SELECT Weekend FROM wk)) AS wamt,
    (SELECT SUM(Target) FROM t WHERE t.Store IS NOT DISTINCT FROM k.Store AND t.Weekend IS NOT DISTINCT FROM (SELECT Weekend FROM wk)) AS wtgt,
    (SELECT COUNT(DISTINCT COALESCE(Country, chr(1))) FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store)
      * (SELECT MAX(Target) FROM t WHERE t.Store IS NOT DISTINCT FROM k.Store) AS sumx,
    (SELECT NULLIF(COUNT(*), 0) FROM (SELECT Product FROM s WHERE s.Store IS NOT DISTINCT FROM k.Store
       GROUP BY Product HAVING SUM(Quantity) > 100)) AS nprod
  FROM stores k
),
m AS (
  SELECT Store,
    greatest(a, CASE WHEN wtgt <> 0 THEN wamt / wtgt END,
      CASE
        WHEN (SELECT n FROM nfmt) > 1000 THEN error('more formats than the hand-written SQL handles')
        WHEN COALESCE(NULLIF(sumx, 0), 0) < 100 THEN a
        ELSE nprod END) AS m0
  FROM b
)
SELECT * FROM m
