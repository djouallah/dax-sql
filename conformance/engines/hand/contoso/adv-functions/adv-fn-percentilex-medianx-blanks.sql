-- the iterated tables' rows (no blank row); a blank value counts as 0
WITH c AS (SELECT c.CustomerKey, coalesce(sum(s.Amount), 0)::DOUBLE AS amt FROM Customer c LEFT JOIN Sales s ON s.CustomerKey = c.CustomerKey GROUP BY c.CustomerKey),
ce AS (SELECT amt, row_number() OVER (ORDER BY amt) AS i, 0.5 * (count(*) OVER () + 1) AS rk FROM c),
pe AS (SELECT min(CASE WHEN i = floor(rk) THEN amt END) AS lo, min(CASE WHEN i = floor(rk) + 1 THEN amt END) AS hi, max(rk) AS rk FROM ce)
SELECT (SELECT median(coalesce(ManagerKey, 0)::DOUBLE) FROM Staff),
  (SELECT quantile_cont(coalesce(ManagerKey, 0)::DOUBLE, 0.5) FROM Staff),
  (SELECT lo + (rk - floor(rk)) * coalesce(hi - lo, 0) FROM pe),
  (SELECT median(amt) FROM c)
