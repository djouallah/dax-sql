-- SUMMARIZECOLUMNS(Product[Brand], Country[Country], Product[Product], m0, m1): Brand and Product
-- of one table (only their existing pairs, with Product's blank row), crossed with every country
-- (with its blank row); a triple whose measures are both blank dropped.
-- m0: [Margin %] over the Sales rows of the product and country (Store's blank row, for Sales'
--   unmatched store keys, in the blank country). m1: COUNTROWS(Customer): the customers of those
--   Sales rows (both directions; its blank row is not counted), blank if none.
WITH geo AS (SELECT s."StoreKey" AS sk, c."Country" AS country FROM Store s JOIN Country c ON c."CountryKey" = s."CountryKey"),
s AS (
  SELECT p."Brand" AS brand, p."Product" AS product, geo.country,
         f."Quantity" * f."Unit Price" AS amt, f."Quantity" * f."Unit Cost" AS cost,
         c."CustomerKey" AS ck
  FROM Sales f
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN geo ON geo.sk = f."StoreKey"
  LEFT JOIN Customer c ON c."CustomerKey" = f."CustomerKey"
),
bp AS (SELECT DISTINCT "Brand" AS brand, "Product" AS product FROM Product UNION SELECT NULL, NULL),
co AS (SELECT "Country" AS country FROM Country UNION SELECT NULL),
g AS (
  SELECT brand, product, country, sum(amt) AS amt, sum(cost) AS cost,
         count(DISTINCT ck) AS ncust
  FROM s GROUP BY ALL
),
r AS (
  SELECT bp.brand, co.country, bp.product,
    CASE WHEN g.amt <> 0 THEN (coalesce(g.amt, 0) - coalesce(g.cost, 0)) / g.amt END AS m0,
    nullif(g.ncust, 0) AS m1
  FROM bp CROSS JOIN co
  LEFT JOIN g ON g.brand IS NOT DISTINCT FROM bp.brand AND g.product IS NOT DISTINCT FROM bp.product
             AND g.country IS NOT DISTINCT FROM co.country
)
SELECT brand, country, product, m0, m1 FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL
