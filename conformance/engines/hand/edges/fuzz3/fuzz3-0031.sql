-- SUMMARIZECOLUMNS('Adjust'[Adjust], VAR v = IF(ISBLANK([Sales YTD]), 0, [Customers]) RETURN v * 2
-- + CALCULATE(MAX(Unit Price), KEEPFILTERS(Weekend IN {TRUE(), FALSE()}))). The items change the
-- measures [Sales YTD] and [Customers] (no date filter otherwise; L = the calendar's last year):
-- Current, Per Customer (neither measure is among its own): YTD = sales ordered in L, Customers =
-- every sale's distinct customer key (a blank one counts); PY: both in the year before L; YTD: both
-- in L; Shipped: YTD = sales shipped in L, Customers = every sale's. The MAX: sales ordered on a
-- calendar date.
WITH items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(Adjust)),
s AS (
  SELECT x.CustomerKey, od.Year AS oy, sd.Year AS sy, od.Weekend, x.Quantity * x."Unit Price" AS amt, x."Unit Price" AS price
  FROM Sales x LEFT JOIN "Date" od ON od."Date" = x."Order Date" LEFT JOIN "Date" sd ON sd."Date" = x."Ship Date"
),
ly AS (SELECT year(MAX("Date")) AS y FROM "Date"),
mx AS (SELECT MAX(price) AS p FROM s WHERE Weekend IN (true, false)),
b AS (
  SELECT i.Adjust,
    CASE i.Adjust
      WHEN 'PY' THEN (SELECT SUM(amt) FROM s WHERE oy = (SELECT y FROM ly) - 1)
      WHEN 'Shipped' THEN (SELECT SUM(amt) FROM s WHERE sy = (SELECT y FROM ly))
      ELSE (SELECT SUM(amt) FROM s WHERE oy = (SELECT y FROM ly)) END AS ytd,
    CASE i.Adjust
      WHEN 'PY' THEN (SELECT COUNT(DISTINCT COALESCE(CustomerKey, -1)) FROM s WHERE oy = (SELECT y FROM ly) - 1)
      WHEN 'YTD' THEN (SELECT COUNT(DISTINCT COALESCE(CustomerKey, -1)) FROM s WHERE oy = (SELECT y FROM ly))
      ELSE (SELECT COUNT(DISTINCT COALESCE(CustomerKey, -1)) FROM s) END AS cust
  FROM items i
)
SELECT b.Adjust, COALESCE(CASE WHEN b.ytd IS NULL THEN 0 ELSE NULLIF(b.cust, 0) END, 0) * 2 + mx.p AS m0
FROM b CROSS JOIN mx
