-- zero rate: straight line; type 1: payments at the start of each period
WITH a AS (SELECT 0.01::DOUBLE AS r)
SELECT -(1200 + 0) / 12.0, -(0 + 12 * -100.0), -(0 + 12 * -100.0), -(1200 + 0) / -100.0,
  -(1000 * pow(1 + r, 12) + 0) * r / ((1 + r) * (pow(1 + r, 12) - 1)),
  -(-1000 * pow(1 + r, 12) + -100 * (1 + r) * (pow(1 + r, 12) - 1) / r)
FROM a
