-- GEOMEAN: a zero makes it 0, blanks are skipped
WITH s AS (SELECT * FROM range(0, 4) t(v)), n AS (SELECT * FROM range(-1, 2) t(v))
SELECT
  (SELECT CASE WHEN bool_or(v = 0) THEN 0 WHEN bool_or(v < 0) THEN -1 ELSE exp(avg(ln(v))) END FROM s),
  (SELECT exp(avg(ln(ManagerKey))) FROM Staff WHERE ManagerKey IS NOT NULL),
  (SELECT CASE WHEN bool_or(v = 0) THEN 0 WHEN bool_or(v < 0) THEN -1 ELSE exp(avg(ln(v))) END FROM n)
