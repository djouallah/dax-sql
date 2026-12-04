-- PRICEMAT = (100 + DIM/B * rate * 100) / (1 + DSM/B * yld) - A/B * rate * 100 (DIM issue to maturity, DSM settlement
-- to maturity, A issue to settlement). Basis 0: 30/360 US days, B 360. Basis 1: actual days, B the length of the year
-- from issue to settlement (366 when it holds a Feb 29, the year's own length when both are in one year, else 365).
WITH c(id, s, m, i, r, yld, basis) AS (VALUES
  (1, DATE '2008-02-15', DATE '2008-04-13', DATE '2007-11-11', 0.061::DOUBLE, 0.061::DOUBLE, 0),
  (2, DATE '2008-02-15', DATE '2008-04-13', DATE '2007-11-11', 0.061::DOUBLE, 0.061::DOUBLE, 1)),
leapday AS (SELECT c.id, count(*) FILTER (WHERE day(dt) = 29 AND month(dt) = 2) AS n FROM c, LATERAL (SELECT unnest(range(c.i, c.s + 1, INTERVAL 1 DAY))::DATE AS dt) GROUP BY c.id),
d AS (SELECT c.*,
    CASE WHEN basis = 0 THEN 360.0
         WHEN year(i) = year(s) THEN CASE WHEN year(i) % 4 = 0 AND (year(i) % 100 <> 0 OR year(i) % 400 = 0) THEN 366.0 ELSE 365.0 END
         WHEN n > 0 THEN 366.0 ELSE 365.0 END AS b,
    CASE WHEN basis = 0 THEN (year(m) - year(i)) * 360 + (month(m) - month(i)) * 30 + (CASE WHEN day(m) = 31 AND least(day(i), 30) = 30 THEN 30 ELSE day(m) END) - least(day(i), 30)
         ELSE date_diff('day', i, m) END AS dim,
    CASE WHEN basis = 0 THEN (year(m) - year(s)) * 360 + (month(m) - month(s)) * 30 + (CASE WHEN day(m) = 31 AND least(day(s), 30) = 30 THEN 30 ELSE day(m) END) - least(day(s), 30)
         ELSE date_diff('day', s, m) END AS dsm,
    CASE WHEN basis = 0 THEN (year(s) - year(i)) * 360 + (month(s) - month(i)) * 30 + (CASE WHEN day(s) = 31 AND least(day(i), 30) = 30 THEN 30 ELSE day(s) END) - least(day(i), 30)
         ELSE date_diff('day', i, s) END AS a
  FROM c JOIN leapday USING (id)),
v AS (SELECT id, (100 + dim / b * r * 100) / (1 + dsm / b * yld) - a / b * r * 100 AS v FROM d)
SELECT (SELECT v FROM v WHERE id = 1), (SELECT v FROM v WHERE id = 2)
