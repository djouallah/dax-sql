-- ODDFPRICE and ODDFYIELD, long first periods: quasi-coupon dates step back from the first coupon by 12/frequency months (month ends kept) to the issue:
-- NC odd periods. E: the normal length of a period (basis 0: 360/f, 1: the actual period around settlement, 3: 365/f);
-- NL_i: a period's length (basis 1: actual, else E). DC: 1 per whole quasi period, issue to its end / NL for the first;
-- A: accrued days (from the issue) to settlement in each period / NL; DSC: settlement to the next quasi-coupon date
-- (basis 0 and 1: E less the days from the previous one); Nq: quasi-coupon dates after that one up to the first coupon;
-- N: coupons after the first coupon up to maturity. With c = 100 * rate / f, v = 1 + yld / f, x = DSC / E:
-- price = redemption / v^(N + Nq + x) + c * DC / v^(Nq + x) + sum(k = 1..N) c / v^(k + Nq + x) - c * A.
-- ODDFYIELD: the yld whose price is pr (Newton steps).
WITH RECURSIVE c(id, kind, s, m, iss, fc, r, x, red, f, basis) AS (VALUES
  (1, 'p', DATE '2008-11-11', DATE '2021-03-01', DATE '2008-03-15', DATE '2009-03-01', 0.0785::DOUBLE, 0.0625::DOUBLE, 100.0::DOUBLE, 2, 0),
  (2, 'p', DATE '2008-06-11', DATE '2021-03-01', DATE '2008-03-15', DATE '2009-03-01', 0.0785::DOUBLE, 0.0625::DOUBLE, 100.0::DOUBLE, 2, 1),
  (3, 'p', DATE '2008-11-11', DATE '2021-03-01', DATE '2008-03-15', DATE '2009-03-01', 0.0785::DOUBLE, 0.0625::DOUBLE, 100.0::DOUBLE, 4, 3),
  (4, 'y', DATE '2008-11-11', DATE '2021-03-01', DATE '2008-03-15', DATE '2009-03-01', 0.0575::DOUBLE, 84.5::DOUBLE, 100.0::DOUBLE, 2, 0)),
q AS (SELECT c.id, k, CAST(CASE WHEN fc = last_day(fc) THEN last_day(fc - to_months((12 // f) * k)) ELSE fc - to_months((12 // f) * k) END AS DATE) AS d
  FROM c, range(0, 400) t(k)),
nc AS (SELECT c.id, (SELECT min(k) FROM q WHERE q.id = c.id AND d <= iss) AS nc,
    (SELECT max(k) FROM q WHERE q.id = c.id AND d > s) AS nq,
    (SELECT count(*) FROM range(1, 1000) t(j) WHERE CAST(CASE WHEN fc = last_day(fc) THEN last_day(fc + to_months((12 // f) * j)) ELSE fc + to_months((12 // f) * j) END AS DATE) <= m) AS n
  FROM c),
per AS (SELECT c.*, nc.nc, nc.nq, nc.n, p.k, p.d AS lo, q2.d AS hi, greatest(iss, p.d) AS st
  FROM c JOIN nc USING (id) JOIN q p ON p.id = c.id AND p.k BETWEEN 1 AND nc.nc JOIN q q2 ON q2.id = c.id AND q2.k = p.k - 1),
pd AS (SELECT per.*,
    CASE WHEN basis = 0 THEN (year(b) - year(a)) * 360 + (month(b) - month(a)) * 30 + (CASE WHEN day(b) = 31 AND least(day(a), 30) = 30 THEN 30 ELSE day(b) END) - least(day(a), 30)
         ELSE date_diff('day', a, b) END::DOUBLE AS dd, w
  FROM per, LATERAL (VALUES ('len', lo, hi), ('dc', st, hi), ('a', st, least(s, hi)), ('pa', lo, s)) t(w, a, b)),
ev AS (SELECT id, k, max(CASE WHEN basis = 1 THEN CASE WHEN w = 'len' THEN dd END WHEN basis = 3 THEN 365.0 / f ELSE 360.0 / f END) AS nl
  FROM pd GROUP BY id, k),
sm AS (SELECT pd.id,
    sum(CASE WHEN w = 'dc' THEN CASE WHEN k = nc THEN dd / nl ELSE 1 END END) AS dcs,
    coalesce(sum(CASE WHEN w = 'a' AND s > st THEN dd / nl END), 0) AS acc,
    max(CASE WHEN k = nq + 1 THEN nl END) AS e,
    max(CASE WHEN k = nq + 1 AND w = 'pa' THEN dd END) AS pa,
    max(CASE WHEN k = nq + 1 AND w = 'len' THEN hi END) AS ncd
  FROM pd JOIN ev USING (id, k) GROUP BY pd.id),
h AS (SELECT c.*, nc.nq, nc.n, sm.dcs, sm.acc, sm.e, 100 * r / f AS cp,
    CASE WHEN basis IN (0, 1) THEN sm.e - sm.pa ELSE date_diff('day', s, sm.ncd) END / sm.e AS w
  FROM c JOIN nc USING (id) JOIN sm USING (id)),
it(id, step, y) AS (
  SELECT id, 0, CASE WHEN kind = 'p' THEN x ELSE 0.1 END FROM h
  UNION ALL
  SELECT it.id, step + 1, CASE WHEN kind = 'p' THEN y ELSE y - (pp[1] - x) / ((pp[2] - pp[1]) / 1e-7) END
  FROM it JOIN h USING (id),
  LATERAL (SELECT list_transform([y, y + 1e-7], lambda t: red / pow(1 + t / f, n + nq + w) + cp * dcs / pow(1 + t / f, nq + w)
      + cp * pow(1 + t / f, -(nq + w)) * (1 - pow(1 + t / f, -n)) / t * f - cp * acc) AS pp)
  WHERE step < 60),
v AS (SELECT h.id, CASE WHEN kind = 'y' THEN y ELSE red / pow(1 + y / f, n + nq + w) + cp * dcs / pow(1 + y / f, nq + w)
      + cp * pow(1 + y / f, -(nq + w)) * (1 - pow(1 + y / f, -n)) / y * f - cp * acc END AS v
  FROM h JOIN it ON it.id = h.id AND step = 60)
SELECT (SELECT v FROM v WHERE id = 1), (SELECT v FROM v WHERE id = 2), (SELECT v FROM v WHERE id = 3), (SELECT v FROM v WHERE id = 4)
