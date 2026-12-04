-- SUMMARIZECOLUMNS(Product[Product], m0, m1, m2), the blank product (Product's blank row: Sales'
-- unmatched keys) and '' among them. m2 is never blank (0 when no customer is cross-filtered by the
-- product's Sales rows), so every product stays.
-- m0: [Shipped Amount] with no date filter: USERELATIONSHIP changes nothing, the sales amount.
-- m1: [Sales PY]: SAMEPERIODLASTYEAR of every date, the dates a year back that Date holds.
-- m2: IF(ISBLANK(COUNTROWS(Customer)), 0, [Sales Amount]).
WITH s AS (
  SELECT p."Product" AS product, f."Quantity" * f."Unit Price" AS amt, d."Date" AS dt, f."CustomerKey" AS ck
  FROM Sales f
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN "Date" d ON d."Date" = f."Order Date"
),
py AS (SELECT DISTINCT ("Date" - INTERVAL 1 YEAR)::date AS dt FROM "Date"),
pyd AS (SELECT dt FROM py WHERE dt IN (SELECT "Date" FROM "Date")),
prods AS (SELECT "Product" AS product FROM Product UNION SELECT NULL),
g AS (
  SELECT product, sum(amt) AS amt, sum(amt) FILTER (WHERE dt IN (SELECT dt FROM pyd)) AS amt_py,
         count(*) AS n
  FROM s GROUP BY ALL
)
SELECT p.product, g.amt AS m0, g.amt_py AS m1,
  CASE WHEN coalesce(g.n, 0) = 0 THEN 0 ELSE g.amt END AS m2
FROM prods p LEFT JOIN g ON g.product IS NOT DISTINCT FROM p.product
