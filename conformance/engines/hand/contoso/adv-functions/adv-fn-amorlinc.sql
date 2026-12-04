-- AMORLINC(cost 2400, purchased 2008-08-19, first period end 2008-12-31, salvage 300, period, rate
-- 0.15, basis 1): period 0 is the year fraction (actual/actual) of a full rate; then full periods
-- of cost * rate while cost - salvage allows, the remainder in the next, then 0.
WITH p AS (SELECT 2400.0 AS cost, DATE '2008-08-19' AS dp, DATE '2008-12-31' AS fp, 300.0 AS salvage, 0.15 AS rate),
     f AS (SELECT *, cost * rate AS one,
                  datediff('day', dp, fp)::DOUBLE / (CASE WHEN (year(fp) % 4 = 0 AND year(fp) % 100 <> 0) OR year(fp) % 400 = 0 THEN 366 ELSE 365 END) * rate * cost AS r0
           FROM p),
     g AS (SELECT *, floor((cost - salvage - r0) / one) AS nfull FROM f)
SELECT v.Value,
       CASE WHEN v.Value = 0 THEN r0
            WHEN v.Value <= nfull THEN one
            WHEN v.Value = nfull + 1 THEN cost - salvage - one * nfull - r0
            ELSE 0 END
FROM g, generate_series(0, 8) v(Value)
ORDER BY v.Value
