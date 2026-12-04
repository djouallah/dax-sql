-- ODDLPRICE: quasi-coupon periods step forward from the last coupon by 12/frequency months (month ends kept)
-- until maturity; DC, A and DSC are the odd period's, the accrued and the remaining days in each, over its normal
-- length NL (basis 0: 30/360 US days, NL 360/frequency; basis 1 and 2: actual days and actual NL; basis 3: NL 365/frequency).
-- price = (redemption + sum(DC/NL) * 100 * rate / f) / (1 + sum(DSC/NL) * yld / f) - sum(A/NL) * 100 * rate / f
-- ODDLYIELD = (redemption + sum(DC/NL) * 100 * rate / f - P) / P * f / sum(DSC/NL), P = pr + sum(A/NL) * 100 * rate / f
WITH c(id, kind, s, m, lc, r, yld, red, f, basis) AS (VALUES
  (1, 'p', DATE '2008-02-07', DATE '2008-12-15', DATE '2007-10-15', 0.0375::DOUBLE, 0.0405::DOUBLE, 100.0::DOUBLE, 2, 1),
  (2, 'p', DATE '2008-05-07', DATE '2008-12-15', DATE '2007-10-15', 0.0375::DOUBLE, 0.0405::DOUBLE, 100.0::DOUBLE, 4, 2),
  (3, 'y', DATE '2008-02-07', DATE '2008-12-15', DATE '2007-10-15', 0.0375::DOUBLE, 99.875::DOUBLE, 100.0::DOUBLE, 2, 1)),
q AS (SELECT c.*, k,
    CAST(CASE WHEN lc = last_day(lc) THEN last_day(lc + to_months((12 // f) * (k - 1))) ELSE lc + to_months((12 // f) * (k - 1)) END AS DATE) AS q0,
    CAST(CASE WHEN lc = last_day(lc) THEN last_day(lc + to_months((12 // f) * k)) ELSE lc + to_months((12 // f) * k) END AS DATE) AS q1
  FROM c, range(1, 200) t(k)),
qq AS (SELECT * FROM q WHERE q0 < m),
pr AS (
  SELECT id, k, 'nl' AS w, q0 AS a, q1 AS b FROM qq
  UNION ALL SELECT id, k, 'dc', q0, least(q1, m) FROM qq
  UNION ALL SELECT id, k, 'a', q0, least(q1, s) FROM qq WHERE s > q0
  UNION ALL SELECT id, k, 'dsc', greatest(s, q0), least(q1, m) FROM qq WHERE least(q1, m) > greatest(s, q0)),
dd AS (SELECT pr.id, pr.k, pr.w, c.f, c.basis,
    CASE WHEN c.basis = 0 THEN (year(b) - year(a)) * 360 + (month(b) - month(a)) * 30
           + (CASE WHEN day(b) = 31 AND least(day(a), 30) = 30 THEN 30 ELSE day(b) END) - least(day(a), 30)
         ELSE date_diff('day', a, b) END::DOUBLE AS d
  FROM pr JOIN c USING (id)),
nl AS (SELECT id, k, CASE WHEN basis IN (1, 2) THEN d WHEN basis = 3 THEN 365.0 / f ELSE 360.0 / f END AS nl FROM dd WHERE w = 'nl'),
sm AS (SELECT dd.id, sum(CASE WHEN w = 'dc' THEN d / nl END) AS dc, coalesce(sum(CASE WHEN w = 'a' THEN d / nl END), 0) AS a,
    sum(CASE WHEN w = 'dsc' THEN d / nl END) AS dsc
  FROM dd JOIN nl USING (id, k) GROUP BY dd.id),
v AS (SELECT id, CASE WHEN kind = 'p' THEN (red + dc * 100 * r / f) / (1 + dsc * yld / f) - a * 100 * r / f
    ELSE (red + dc * 100 * r / f - (yld + a * 100 * r / f)) / (yld + a * 100 * r / f) * f / dsc END AS v FROM sm JOIN c USING (id))
SELECT (SELECT v FROM v WHERE id = 1), (SELECT v FROM v WHERE id = 2), (SELECT v FROM v WHERE id = 3)
