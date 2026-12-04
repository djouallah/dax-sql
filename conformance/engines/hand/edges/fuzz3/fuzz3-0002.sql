-- ADDCOLUMNS(VALUES('Date'[Quarter]), Shipped Amount, Sales vs Target): every quarter and the Date
-- blank row (Direct Lake); Shipped follows the ship date (a blank or out-of-calendar ship date
-- reaches the blank row); Sales vs Target = DIVIDE(order-date sales, targets)
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
s AS (
  SELECT od.Quarter AS oq, sd.Quarter AS sq, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN "Date" od ON od."Date" = x."Order Date" LEFT JOIN "Date" sd ON sd."Date" = x."Ship Date"
),
t AS (SELECT d.Quarter, x.Target FROM Target x LEFT JOIN "Date" d ON d."Date" = x."Date"),
m AS (
  SELECT q.Quarter,
    (SELECT SUM(amt) FROM s WHERE s.sq IS NOT DISTINCT FROM q.Quarter) AS shipped,
    (SELECT SUM(amt) FROM s WHERE s.oq IS NOT DISTINCT FROM q.Quarter) AS amt,
    (SELECT SUM(Target) FROM t WHERE t.Quarter IS NOT DISTINCT FROM q.Quarter) AS tgt
  FROM q
)
SELECT Quarter, shipped, CASE WHEN tgt <> 0 THEN amt / tgt END FROM m
