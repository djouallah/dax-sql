-- Order lines of orders up to 15 with the running amount by order and line.
WITH t AS (
  SELECT "Order Number" AS o, "Line Number" AS l, Quantity * "Net Price" AS amt
  FROM Sales WHERE "Order Number" <= 15)
SELECT o, l, amt, sum(amt) OVER (ORDER BY o, l ROWS UNBOUNDED PRECEDING)
FROM t ORDER BY o, l
