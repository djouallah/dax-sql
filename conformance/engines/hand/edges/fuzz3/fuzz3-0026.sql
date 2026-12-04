-- TOPN(2, ADDCOLUMNS(VALUES('Date'[Month]), MINX(VALUES('Product'[Brand]), [Customers No Blank])),
-- m0 DESC, Month ASC). The measure's context transition takes the month too: per month, the least
-- of each brand's (blank: no brand, or no known product) non-blank distinct customers.
WITH mo AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
b AS (
  SELECT d.Month, p.Brand, COUNT(DISTINCT x.CustomerKey) AS n
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"
  GROUP BY d.Month, p.Brand
),
m AS (SELECT mo.Month, (SELECT MIN(NULLIF(n, 0)) FROM b WHERE b.Month IS NOT DISTINCT FROM mo.Month) AS m0 FROM mo)
SELECT Month, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Month ASC NULLS FIRST) AS r FROM m) WHERE r <= 2
