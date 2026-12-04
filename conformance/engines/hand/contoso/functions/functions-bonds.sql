-- Coupon bonds. Coupon dates step back from maturity by 12 / frequency months; PCD is the last one
-- on or before settlement, NCD the next; N the coupons after settlement up to maturity. Basis 0
-- (30/360 US): E = 360 / frequency, A = the 30/360 days from PCD to settlement, DSC = E - A; basis 1:
-- actual days. PRICE = redemption / (1 + y/f)^(N - 1 + DSC/E) + sum over k = 1..N of
-- 100 rate / f / (1 + y/f)^(k - 1 + DSC/E) - 100 rate / f * A / E; YIELD solves PRICE = price
-- by Newton's method. DURATION: the cash flows' times (in years) weighted by their present values.
-- ACCRINTM (basis 3) = par * rate * days / 365. COUPDAYS = E, COUPDAYBS = A, COUPDAYSNC = DSC.
WITH RECURSIVE
bonds(id, settle, mat, freq) AS (VALUES ('price', DATE '2008-02-15', DATE '2017-11-15', 2), ('yield', DATE '2008-02-15', DATE '2016-11-15', 2),
                                        ('duration', DATE '2018-07-01', DATE '2048-01-01', 2), ('coup', DATE '2011-01-25', DATE '2011-11-15', 2),
                                        ('coupnum', DATE '2007-01-25', DATE '2008-11-15', 2)),
cd AS (SELECT id, settle, mat, freq, k,
              CASE WHEN last_day(mat) = mat THEN last_day(mat - to_months(k * 12 // freq)) ELSE mat - to_months(k * 12 // freq) END::DATE AS c
       FROM bonds, range(0, 200) r(k)),
b AS (SELECT id, any_value(settle) AS settle, any_value(freq) AS f,
             max(c) FILTER (WHERE c <= settle) AS pcd, min(c) FILTER (WHERE c > settle) AS ncd,
             count(*) FILTER (WHERE c > settle) AS n
      FROM cd GROUP BY id),
-- basis 0 day counts
b0 AS (SELECT id, f, n, 360.0 / f AS e,
              (year(settle) - year(pcd)) * 360 + (month(settle) - month(pcd)) * 30
                + (CASE WHEN day(settle) = 31 AND day(pcd) >= 30 THEN 30 ELSE day(settle) END - CASE WHEN day(pcd) = 31 THEN 30 ELSE day(pcd) END) AS a
       FROM b),
p AS (SELECT id, f, n, e, a, e - a AS dsc FROM b0),
yld(i, y) AS (
  SELECT 0, 0.0575::DOUBLE
  UNION ALL
  SELECT i + 1, y - ((SELECT 100 / pow(1 + y / f, n - 1 + dsc / e)
                             + (SELECT sum(100 * 0.0575 / f / pow(1 + y / f, k - 1 + dsc / e)) FROM range(1, n + 1) r(k))
                             - 100 * 0.0575 / f * a / e - 95.04287 FROM p WHERE id = 'yield')
                    / (SELECT -(n - 1 + dsc / e) / f * 100 / pow(1 + y / f, n + dsc / e)
                             + (SELECT sum(-(k - 1 + dsc / e) / f * 100 * 0.0575 / f / pow(1 + y / f, k + dsc / e)) FROM range(1, n + 1) r(k))
                       FROM p WHERE id = 'yield'))
  FROM yld WHERE i < 50),
-- basis 1 (actual) for DURATION and COUP*
d1 AS (SELECT id, f, n, datediff('day', pcd, settle) AS a, datediff('day', pcd, ncd) AS e, datediff('day', settle, ncd) AS dsc, pcd, ncd FROM b),
dur AS (SELECT k, k - 1 + dsc / e AS t, 100 * 0.08 / f + CASE WHEN k = n THEN 100 ELSE 0 END AS cf, f
        FROM d1, range(1, n + 1) r(k) WHERE id = 'duration')
SELECT (SELECT 100 / pow(1 + 0.065 / f, n - 1 + dsc / e)
               + (SELECT sum(100 * 0.0575 / f / pow(1 + 0.065 / f, k - 1 + dsc / e)) FROM range(1, n + 1) r(k))
               - 100 * 0.0575 / f * a / e FROM p WHERE id = 'price'),
       (SELECT y FROM yld WHERE i = 50),
       (SELECT sum(t * cf / pow(1 + 0.09 / f, t)) / sum(cf / pow(1 + 0.09 / f, t)) / any_value(f) FROM dur),
       1000 * 0.1 * datediff('day', DATE '2008-04-01', DATE '2008-06-15') / 365.0,
       (SELECT e FROM d1 WHERE id = 'coup'), (SELECT a FROM d1 WHERE id = 'coup'), (SELECT dsc FROM d1 WHERE id = 'coup'),
       (SELECT ncd::TIMESTAMP FROM d1 WHERE id = 'coup'), (SELECT pcd::TIMESTAMP FROM d1 WHERE id = 'coup'),
       (SELECT n FROM d1 WHERE id = 'coupnum')
