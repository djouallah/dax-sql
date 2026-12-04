-- SUMMARIZECOLUMNS(Product[Product], Date[Year], regions but Africa, products but Twin A, m0):
-- two tables, so every (product, year) pair; a pair whose m0 is blank dropped.
-- m0 = COUNTROWS(CROSSJOIN(VALUES(Region[Region]), VALUES(Customer[Segment]))) - X:
--   VALUES(Region[Region]): the regions the filter leaves (with the blank one; Sales filters no
--   region). VALUES(Customer[Segment]): segments of the customers of the pair's Sales rows (both
--   directions; Customer's blank row too, for a row with no matching customer). No rows: blank.
--   X: max quantity by ship date (USERELATIONSHIP) over PARALLELPERIOD(+1 quarter) of the year's
--   dates (the whole quarters, one later, inside Date), for the product and the regions kept.
WITH st AS (
  SELECT s."StoreKey" AS sk, r."Region" AS region
  FROM Store s JOIN Country c ON c."CountryKey" = s."CountryKey" JOIN Region r ON r."RegionKey" = c."RegionKey"
),
s AS (
  SELECT p."Product" AS product, od."Year" AS yr, sd."Date" AS ship, f."Quantity" AS qty,
         f."CustomerKey" AS ck
  FROM Sales f
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN "Date" od ON od."Date" = f."Order Date"
  LEFT JOIN "Date" sd ON sd."Date" = f."Ship Date"
  LEFT JOIN st ON st.sk = f."StoreKey"
  WHERE st.region IS DISTINCT FROM 'Africa'
),
prods AS (SELECT "Product" AS product FROM Product UNION SELECT NULL),
pr AS (SELECT product FROM prods WHERE product IS DISTINCT FROM 'Twin A'),
yrs AS (
  SELECT "Year" AS yr,
    (date_trunc('quarter', min("Date")) + INTERVAL 3 MONTH)::date AS p0,
    (date_trunc('quarter', max("Date")) + INTERVAL 6 MONTH - INTERVAL 1 DAY)::date AS p1
  FROM "Date" GROUP BY "Year"
),
nreg AS (SELECT count(*) AS n FROM (SELECT "Region" AS region FROM Region UNION SELECT NULL) WHERE region IS DISTINCT FROM 'Africa'),
x AS (
  SELECT pr.product, y.yr,
    (SELECT count(DISTINCT coalesce(c."Segment", '<blank>'))
       FROM s LEFT JOIN Customer c ON c."CustomerKey" = s.ck
       WHERE s.product IS NOT DISTINCT FROM pr.product AND s.yr = y.yr) AS nseg,
    (SELECT max(s.qty) FROM s
       WHERE s.product IS NOT DISTINCT FROM pr.product AND s.ship BETWEEN y.p0 AND y.p1) AS mq
  FROM pr CROSS JOIN yrs y
),
r AS (
  SELECT product, yr,
    CASE WHEN nseg > 0 OR mq IS NOT NULL THEN coalesce(CASE WHEN nseg > 0 THEN nseg * (SELECT n FROM nreg) END, 0) - coalesce(mq, 0) END AS m0
  FROM x
)
SELECT product, yr, m0 FROM r WHERE m0 IS NOT NULL
