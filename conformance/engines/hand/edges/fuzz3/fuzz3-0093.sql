-- ADDCOLUMNS(VALUES(Product[Product]), [Sales YTD] + SUM(Sales[Discount])): VALUES has '' and the
-- blank product (Product's blank row: Sales' unmatched keys). [Sales YTD] turns the row into a
-- filter: the product's sales from Jan 1 of the last date's year to the last date; SUM has no
-- transition: every row's discount.
WITH ytd AS (SELECT make_date(year(max("Date")), 1, 1) AS d0, max("Date") AS d1 FROM "Date"),
s AS (
  SELECT p."Product" AS product, f."Quantity" * f."Unit Price" AS amt, d."Date" AS dt
  FROM Sales f LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  JOIN "Date" d ON d."Date" = f."Order Date"
),
prods AS (SELECT "Product" AS product FROM Product UNION SELECT NULL),
disc AS (SELECT sum("Discount") AS d FROM Sales)
SELECT pr.product,
  CASE WHEN y.a IS NULL AND (SELECT d FROM disc) IS NULL THEN NULL
       ELSE coalesce(y.a, 0) + coalesce((SELECT d FROM disc), 0) END AS m0
FROM prods pr
LEFT JOIN (SELECT product, sum(amt) AS a FROM s, ytd WHERE s.dt BETWEEN ytd.d0 AND ytd.d1 GROUP BY product) y
  ON y.product IS NOT DISTINCT FROM pr.product
