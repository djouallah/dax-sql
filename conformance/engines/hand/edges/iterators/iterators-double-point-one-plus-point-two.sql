-- Order 9011: the double prices summed (0.1 + 0.2 in floating point), compared to 0.3 with = and
-- ==, rounded to 10 places, minus 0.3; the fixed-decimal costs summed, compared to 0.0002.
WITH s AS (
  SELECT SUM("Unit Price") AS p, SUM("Unit Cost") AS c FROM Sales WHERE "Order Number" = 9011)
SELECT p, p = 0.3::DOUBLE, p = 0.3::DOUBLE, round(p, 10) = 0.3::DOUBLE, p - 0.3::DOUBLE, c, c = 0.0002
FROM s
