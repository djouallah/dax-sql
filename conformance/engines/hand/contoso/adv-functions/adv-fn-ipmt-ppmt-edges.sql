-- IPMT, PPMT, ISPMT, CUMIPMT: a period's interest is the rate times the balance left after the
-- previous periods (type 1: payments at the start, none for the first period)
WITH a AS (SELECT 0.01::DOUBLE r, 12 n, 1000::DOUBLE pv),
p AS (SELECT r, n, pv, -pv * r * pow(1 + r, n) / (pow(1 + r, n) - 1) AS pmt0 FROM a),
b AS (SELECT *, pmt0 / (1 + r) AS pmt1 FROM p)
SELECT
  pmt0 - (pmt0 + pv * r),
  0.0,
  pmt0 - (-(pv * pow(1 + r, 11) + pmt0 * (pow(1 + r, 11) - 1) / r) * r),
  CASE WHEN 13 > n THEN -1 END,
  -pv * r * (1 - 0 / n),
  (SELECT sum(CASE WHEN k = 1 THEN 0 ELSE (-(pv * pow(1 + r, k - 2) + pmt1 * (1 + r) * (pow(1 + r, k - 2) - 1) / r) - pmt1) * r END) FROM range(1, 13) t(k))
FROM b
