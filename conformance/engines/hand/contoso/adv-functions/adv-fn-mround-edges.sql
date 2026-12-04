-- MROUND: the nearest multiple, halves away from zero; a multiple of 0 gives 0; signs that differ are an error; MROUND of BLANK is BLANK
WITH m(n, d) AS (VALUES (10.0, 3.0), (-10.0, -3.0), (1.3, 0.2), (5.0, 0.0), (7.5, 5.0), (10.0, -3.0), (NULL, 2.0))
SELECT
  max(CASE WHEN n = 10 AND d = 3 THEN r END), max(CASE WHEN n = -10 THEN r END), max(CASE WHEN n = 1.3 THEN r END),
  max(CASE WHEN d = 0 THEN r END), max(CASE WHEN n = 7.5 THEN r END), max(CASE WHEN d = -3 AND n = 10 THEN r END),
  max(CASE WHEN n IS NULL THEN r END)
FROM (SELECT n, d, CASE WHEN n IS NULL THEN NULL WHEN d = 0 THEN 0 WHEN sign(n) * sign(d) < 0 THEN -999 ELSE round(n / d) * d END AS r FROM m)
