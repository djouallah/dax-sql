-- inverse distributions: a probability of 0 or 1 (and CONFIDENCE.T of one value, no degree of
-- freedom) is an error; the others solved by Newton's method on the CDF, each CDF the Simpson
-- integral of its density from 0 (normal and t symmetric about 0)
WITH RECURSIVE
z(k, x) AS (   -- standard normal: integral of the density from 0 to x = 0.975 - 0.5
  SELECT 0, 1.0::DOUBLE
  UNION ALL
  SELECT k + 1, x - ((SELECT sum(CASE WHEN i = 0 OR i = 4000 THEN 1 WHEN i % 2 = 1 THEN 4 ELSE 2 END
                                * exp(-pow(i * x / 4000, 2) / 2)) * (x / 4000) / 3 / sqrt(2 * pi())
                      FROM range(0, 4001) r(i)) - (0.975 - 0.5)) / (exp(-x * x / 2) / sqrt(2 * pi()))
  FROM z WHERE k < 12),
t(k, x) AS (   -- t with 10 degrees of freedom: integral from 0 to x = (1 - 0.05) / 2
  SELECT 0, 2.0::DOUBLE
  UNION ALL
  SELECT k + 1, x - ((SELECT sum(CASE WHEN i = 0 OR i = 4000 THEN 1 WHEN i % 2 = 1 THEN 4 ELSE 2 END
                                * pow(1 + pow(i * x / 4000, 2) / 10, -(10 + 1) / 2)) * (x / 4000) / 3
                      FROM range(0, 4001) r(i)) * exp(lgamma((10 + 1) / 2) - lgamma(10 / 2)) / sqrt(10 * pi())
                     - (1 - 0.05) / 2)
                    / (exp(lgamma((10 + 1) / 2) - lgamma(10 / 2)) / sqrt(10 * pi()) * pow(1 + x * x / 10, -(10 + 1) / 2))
  FROM t WHERE k < 12),
b(k, x) AS (   -- beta(2, 3): integral of x^(a-1) (1-x)^(b-1) / B(a, b) from 0 to x = 0.5
  SELECT 0, 0.4::DOUBLE
  UNION ALL
  SELECT k + 1, x - ((SELECT sum(CASE WHEN i = 0 OR i = 4000 THEN 1 WHEN i % 2 = 1 THEN 4 ELSE 2 END
                                * pow(i * x / 4000, 2 - 1) * pow(1 - i * x / 4000, 3 - 1)) * (x / 4000) / 3
                      FROM range(0, 4001) r(i)) / exp(lgamma(2) + lgamma(3) - lgamma(2 + 3)) - 0.5)
                    / (pow(x, 2 - 1) * pow(1 - x, 3 - 1) / exp(lgamma(2) + lgamma(3) - lgamma(2 + 3)))
  FROM b WHERE k < 12),
zs AS (SELECT x FROM z WHERE k = 12)
SELECT
  CASE WHEN 0 <= 0 OR 0 >= 1 THEN -999 END,
  CASE WHEN 1 <= 0 OR 1 >= 1 THEN -999 END,
  0.0,               -- NORM.S.INV(0.5): the density's integral from 0 to 0 is 0.5 - 0.5
  (SELECT x FROM t WHERE k = 12),
  (SELECT x * x FROM zs),   -- chi-square, one degree of freedom: the square of a standard normal, right tail 0.05 = two tails of z
  (SELECT 1 + (3 - 1) * x FROM b WHERE k = 12),
  CASE WHEN 1 - 1 < 1 THEN -999 END,
  (SELECT x * 2.5 / sqrt(50) FROM zs)
