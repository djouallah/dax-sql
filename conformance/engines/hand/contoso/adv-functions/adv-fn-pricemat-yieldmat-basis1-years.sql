-- PRICEMAT = (100 + DIM/B * rate * 100) / (1 + DSM/B * yld) - A/B * rate * 100;
-- YIELDMAT = ((1 + DIM/B * rate) / (pr / 100 + A/B * rate) - 1) * B / DSM
-- (DIM issue to maturity, DSM settlement to maturity, A issue to settlement, actual days). Basis 1: B is the length of
-- the year from issue to settlement (366 when it holds a Feb 29, the year's own length when both are in one year, else 365).
WITH c(id, kind, s, m, i, r, x) AS (VALUES
  (1, 'p', DATE '2009-02-15', DATE '2009-04-13', DATE '2008-03-01', 0.061::DOUBLE, 0.061::DOUBLE),
  (2, 'y', DATE '2009-02-15', DATE '2009-04-13', DATE '2008-03-01', 0.061::DOUBLE, 99.5::DOUBLE),
  (3, 'p', DATE '2008-06-15', DATE '2009-04-13', DATE '2007-11-11', 0.061::DOUBLE, 0.05::DOUBLE),
  (4, 'y', DATE '2008-06-15', DATE '2009-04-13', DATE '2007-11-11', 0.061::DOUBLE, 99.5::DOUBLE)),
leapday AS (SELECT c.id, count(*) FILTER (WHERE day(dt) = 29 AND month(dt) = 2) AS n FROM c, LATERAL (SELECT unnest(range(c.i, c.s + 1, INTERVAL 1 DAY))::DATE AS dt) GROUP BY c.id),
d AS (SELECT c.*,
    CASE WHEN year(i) = year(s) THEN CASE WHEN year(i) % 4 = 0 AND (year(i) % 100 <> 0 OR year(i) % 400 = 0) THEN 366.0 ELSE 365.0 END
         WHEN n > 0 THEN 366.0 ELSE 365.0 END AS b,
    date_diff('day', i, m) AS dim, date_diff('day', s, m) AS dsm, date_diff('day', i, s) AS a
  FROM c JOIN leapday USING (id)),
v AS (SELECT id, CASE WHEN kind = 'p' THEN (100 + dim / b * r * 100) / (1 + dsm / b * x) - a / b * r * 100
    ELSE ((1 + dim / b * r) / (x / 100 + a / b * r) - 1) * b / dsm END AS v FROM d)
SELECT (SELECT v FROM v WHERE id = 1), (SELECT v FROM v WHERE id = 2), (SELECT v FROM v WHERE id = 3), (SELECT v FROM v WHERE id = 4)
