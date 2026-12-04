-- Coupons step back from maturity by 12/frequency months (month ends kept); day counts per basis:
-- 0 US 30/360, 1 actual/actual, 2 actual/360, 3 actual/365, 4 European 30/360.
WITH b AS (SELECT range AS basis FROM range(0, 5)),
     cd AS (SELECT k, DATE '2028-11-15' - to_months(6 * k) AS d FROM range(0, 40) r(k)),
     pc AS (SELECT max(d) AS prv FROM cd WHERE d <= DATE '2024-01-25'),
     nc AS (SELECT min(d) AS nxt FROM cd WHERE d > DATE '2024-01-25'),
     cn AS (SELECT count(*) AS num FROM cd WHERE d > DATE '2024-01-25'),
     cd2 AS (SELECT last_day(DATE '2028-08-31' - to_months(6 * k)) AS d FROM range(0, 40) r(k)),
     n2 AS (SELECT min(d) AS ncd FROM cd2 WHERE d > DATE '2024-02-29'),
     x AS (SELECT basis, prv, nxt, num, ncd FROM b, pc, nc, cn, n2)
SELECT basis,
       CASE basis WHEN 1 THEN date_diff('day', prv, nxt) WHEN 3 THEN 365.0 / 2 ELSE 360.0 / 2 END,
       CASE WHEN basis IN (0, 4) THEN (year(DATE '2024-01-25') - year(prv)) * 360 + (month(DATE '2024-01-25') - month(prv)) * 30 + (least(day(DATE '2024-01-25'), 30) - least(day(prv), 30))
            ELSE date_diff('day', prv, DATE '2024-01-25') END,
       num, CAST(ncd AS TIMESTAMP)
FROM x ORDER BY basis
