-- PRICE: coupon dates step back from maturity by 12/frequency months (month ends kept); N coupons after settlement,
-- A days from the previous coupon to settlement, DSC to the next, E the period's length (basis 0: 30/360 US, E 360/f,
-- DSC = E - A; basis 1: actual days and actual E). With c = 100 * rate / f and v = 1 + yld / f:
-- N > 1: redemption / v^(N - 1 + DSC/E) + sum(k = 1..N) c / v^(k - 1 + DSC/E) - c * A/E
-- N = 1: (redemption + c) / (1 + DSC/E * yld / f) - c * A/E.  YIELD: the yld whose PRICE is pr (Newton steps).
WITH RECURSIVE c(id, kind, s, m, r, x, red, f, basis) AS (VALUES
  (1, 'p', DATE '2024-02-29', DATE '2030-08-31', 0.05::DOUBLE, 0.06::DOUBLE, 100.0::DOUBLE, 2, 1),
  (2, 'y', DATE '2024-02-29', DATE '2030-08-31', 0.05::DOUBLE, 95.0::DOUBLE, 100.0::DOUBLE, 4, 0),
  (3, 'p', DATE '2024-01-01', DATE '2024-06-01', 0.05::DOUBLE, 0.06::DOUBLE, 100.0::DOUBLE, 2, 0)),
cd AS (SELECT id, CAST(CASE WHEN m = last_day(m) THEN last_day(m - to_months((12 // f) * k)) ELSE m - to_months((12 // f) * k) END AS DATE) AS d
  FROM c, range(0, 400) t(k)),
pn AS (SELECT c.*, (SELECT max(d) FROM cd WHERE cd.id = c.id AND d <= s) AS pcd, (SELECT min(d) FROM cd WHERE cd.id = c.id AND d > s) AS ncd,
    (SELECT count(*) FROM cd WHERE cd.id = c.id AND d > s) AS n FROM c),
g AS (SELECT pn.*,
    CASE WHEN basis = 1 THEN date_diff('day', pcd, ncd) WHEN basis = 3 THEN 365.0 / f ELSE 360.0 / f END AS e,
    CASE WHEN basis = 0 THEN (year(s) - year(pcd)) * 360 + (month(s) - month(pcd)) * 30 + (CASE WHEN day(s) = 31 AND least(day(pcd), 30) = 30 THEN 30 ELSE day(s) END) - least(day(pcd), 30)
         ELSE date_diff('day', pcd, s) END::DOUBLE AS a,
    100 * r / f AS cp
  FROM pn),
h AS (SELECT g.*, CASE WHEN basis = 0 THEN e - a ELSE date_diff('day', s, ncd) END / e AS w FROM g),
it(id, step, y) AS (
  SELECT id, 0, CASE WHEN kind = 'p' THEN x ELSE 0.1 END FROM h
  UNION ALL
  SELECT it.id, step + 1, CASE WHEN kind = 'p' THEN y ELSE y - (pp[1] - x) / ((pp[2] - pp[1]) / 1e-7) END
  FROM it JOIN h USING (id),
  LATERAL (SELECT list_transform([y, y + 1e-7], lambda t: CASE WHEN n = 1 THEN (red + cp) / (1 + w * t / f) - cp * a / e
      ELSE red / pow(1 + t / f, n - 1 + w) + cp * pow(1 + t / f, -w) * (1 - pow(1 + t / f, -n)) / (1 - pow(1 + t / f, -1)) - cp * a / e END) AS pp)
  WHERE step < 60),
v AS (SELECT h.id, CASE WHEN kind = 'y' THEN y WHEN n = 1 THEN (red + cp) / (1 + w * y / f) - cp * a / e
      ELSE red / pow(1 + y / f, n - 1 + w) + cp * pow(1 + y / f, -w) * (1 - pow(1 + y / f, -n)) / (1 - pow(1 + y / f, -1)) - cp * a / e END AS v
  FROM h JOIN it ON it.id = h.id AND step = 60)
SELECT (SELECT v FROM v WHERE id = 1), (SELECT v FROM v WHERE id = 2), (SELECT v FROM v WHERE id = 3)
