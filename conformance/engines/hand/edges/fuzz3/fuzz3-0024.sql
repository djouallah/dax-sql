-- SUMMARIZECOLUMNS('Product'[Color], brands "Ünïcorn" and "Fabrikam", m0, m1, m2): the colors of
-- those brands' products (m1 = COUNTROWS('Store') is never blank). Per color, sales of the color's
-- products of those brands:
-- m0: Margin % of the sales ordered in the calendar's last year (TOTALYTD of every date).
-- m1: Store's rows.
-- m2: Shipped Amount of the sales of stores whose format >= "Outlet", shipped in a quarter other
--   than Q3 or on no calendar date (the Date blank row's blank quarter is not "Q3").
WITH pr AS (SELECT * FROM Product WHERE Brand IN ('Ünïcorn', 'Fabrikam')),
colors AS (SELECT DISTINCT Color FROM pr),
ly AS (SELECT year(MAX("Date")) AS y FROM "Date"),
s AS (
  SELECT pr.Color, od.Year AS oy, sd.Quarter AS sq, sp.Format,
    x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x JOIN pr ON pr.ProductKey = x.ProductKey
  LEFT JOIN "Date" od ON od."Date" = x."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = x."Ship Date"
  LEFT JOIN StoreProfile sp ON sp.StoreKey = x.StoreKey AND x.StoreKey IN (SELECT StoreKey FROM Store)
),
b AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color AND s.oy = (SELECT y FROM ly)) AS amt,
    (SELECT SUM(cost) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color AND s.oy = (SELECT y FROM ly)) AS cost,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color AND lower(s.Format) >= 'outlet'
       AND s.sq IS DISTINCT FROM 'Q3') AS shipped
  FROM colors c
)
SELECT Color,
  CASE WHEN amt <> 0 THEN (COALESCE(amt, 0) - COALESCE(cost, 0)) / amt END AS m0,
  (SELECT COUNT(*) FROM Store) AS m1,
  shipped AS m2
FROM b
