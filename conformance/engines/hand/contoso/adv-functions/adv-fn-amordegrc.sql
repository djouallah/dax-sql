-- AMORDEGRC(cost 2400, purchased 2008-08-19, first period end 2008-12-31, salvage 300, period, rate,
-- basis 1), the way Power BI computes it: the rate times a coefficient of the life 1 / rate (1.5 up
-- to 4 years, 2 up to 6, 2.5 past); period 0 is the year fraction (actual/actual) of that, rounded;
-- each later period that rate of the remaining cost, but the period two before the life rounded up
-- to whole years takes half the remaining cost and the next one the rest; once the remaining cost
-- is under the salvage value, 0. Each period's depreciation is rounded.
WITH RECURSIVE params(col, rate) AS (VALUES ('dep', 0.15)),
f AS (SELECT col, rate, 2400.0::DOUBLE AS cost, 300.0::DOUBLE AS salvage, 1 / rate AS life,
             rate * CASE WHEN 1 / rate <= 4 THEN 1.5 WHEN 1 / rate <= 6 THEN 2 ELSE 2.5 END AS r,
             datediff('day', DATE '2008-08-19', DATE '2008-12-31')::DOUBLE
               / (CASE WHEN (2008 % 4 = 0 AND 2008 % 100 <> 0) OR 2008 % 400 = 0 THEN 366 ELSE 365 END) AS yf
      FROM params),
d(col, k, dep, rem, r, life, salvage) AS (
  SELECT col, 0, round(yf * r * cost), cost - round(yf * r * cost), r, life, salvage FROM f
  UNION ALL
  SELECT col, k + 1,
         CASE WHEN rem < salvage THEN 0 WHEN ceil(life) - (k + 1) = 2 THEN rem * 0.5 ELSE r * rem END,
         rem - CASE WHEN rem < salvage THEN 0 WHEN ceil(life) - (k + 1) = 2 THEN rem * 0.5 ELSE r * rem END,
         CASE WHEN ceil(life) - (k + 1) = 2 THEN 1 ELSE r END, life, salvage
  FROM d WHERE k < 20)
SELECT k, round(dep) FROM d WHERE k <= 6 ORDER BY k
