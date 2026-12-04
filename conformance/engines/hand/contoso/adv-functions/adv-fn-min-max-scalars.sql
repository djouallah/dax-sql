-- Two-argument MIN/MAX order blank just below 0 (above negatives).
WITH v(a, b, k) AS (VALUES (NULL::INT, 1, 1), (NULL, -1, 2), (-1, NULL, 3))
SELECT
  (SELECT CASE WHEN (coalesce(a, 0), a IS NOT NULL) <= (coalesce(b, 0), b IS NOT NULL) THEN a ELSE b END FROM v WHERE k = 1),
  (SELECT CASE WHEN (coalesce(a, 0), a IS NOT NULL) <= (coalesce(b, 0), b IS NOT NULL) THEN a ELSE b END FROM v WHERE k = 2),
  (SELECT CASE WHEN (coalesce(a, 0), a IS NOT NULL) >= (coalesce(b, 0), b IS NOT NULL) THEN a ELSE b END FROM v WHERE k = 3),
  true, least(DATE '2024-01-01', DATE '2023-06-01')::TIMESTAMP
