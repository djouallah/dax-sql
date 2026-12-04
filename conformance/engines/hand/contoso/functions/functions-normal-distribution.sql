-- The standard normal cumulative Phi(z) = 1/2 + sum over n of (-1)^n z^(2n+1) / (2^n n! (2n+1)) / sqrt(2 pi),
-- its density exp(-z^2 / 2) / sqrt(2 pi); NORM.DIST(x, m, s) of z = (x - m) / s (the density over s);
-- the inverses solve Phi(z) = p by Newton's method from 0 (NORM.INV = m + s z).
-- EXPON.DIST = 1 - exp(-lambda x); POISSON.DIST: e^-mu mu^k / k!, summed over 0..k when cumulative.
WITH RECURSIVE inv(i, p, z) AS (
  SELECT 0, p, 0.0::DOUBLE FROM (VALUES (0.908789::DOUBLE)) v(p)
  UNION ALL
  SELECT i + 1, p,
         z - ((SELECT 0.5 + sum(CASE WHEN n % 2 = 0 THEN 1 ELSE -1 END * pow(z, 2 * n + 1) / (pow(2, n) * exp(lgamma(n + 1)) * (2 * n + 1)))
                     / sqrt(2 * pi()) FROM range(0, 120) r(n)) - p) / (exp(-z * z / 2) / sqrt(2 * pi()))
  FROM inv WHERE i < 30),
phi AS (SELECT z, (SELECT 0.5 + sum(CASE WHEN n % 2 = 0 THEN 1 ELSE -1 END * pow(z, 2 * n + 1) / (pow(2, n) * exp(lgamma(n + 1)) * (2 * n + 1)))
                          / sqrt(2 * pi()) FROM range(0, 120) r(n)) AS cdf
        FROM (VALUES ((42 - 40) / 1.5::DOUBLE), (1.333333::DOUBLE)) v(z)),
s AS (SELECT z FROM inv WHERE i = 30)
SELECT (SELECT cdf FROM phi WHERE z = (42 - 40) / 1.5::DOUBLE),
       exp(-pow((42 - 40) / 1.5::DOUBLE, 2) / 2) / sqrt(2 * pi()) / 1.5,
       (SELECT 40 + 1.5 * z FROM s),
       (SELECT cdf FROM phi WHERE z = 1.333333::DOUBLE),
       (SELECT z FROM s),
       1 - exp(-10 * 0.2),
       (SELECT sum(exp(-5) * pow(5, k) / exp(lgamma(k + 1))) FROM range(0, 2 + 1) r(k)),
       exp(-5) * pow(5, 2) / exp(lgamma(2 + 1))
