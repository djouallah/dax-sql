-- Order lines of orders up to 15, each with the amount of the line before it by amount descending
-- (then order, line).
WITH t AS (
  SELECT "Order Number" AS o, "Line Number" AS l, Quantity * "Net Price" AS amt
  FROM Sales WHERE "Order Number" <= 15)
SELECT o, l, amt, lag(amt) OVER (ORDER BY amt DESC, o, l)
FROM t ORDER BY o, l
