-- ISAFTER orders blank just below 0 (above negatives): key (value with blank as 0, not blank).
WITH v(a, b) AS (VALUES (NULL::INT, 0), (0, NULL), (-1, NULL), (NULL, NULL))
SELECT
  max(CASE WHEN a IS NULL AND b = 0 THEN (coalesce(a, 0), a IS NOT NULL) > (coalesce(b, 0), b IS NOT NULL) END),
  max(CASE WHEN a = 0 THEN (coalesce(a, 0), a IS NOT NULL) > (coalesce(b, 0), b IS NOT NULL) END),
  max(CASE WHEN a = -1 THEN (coalesce(a, 0), a IS NOT NULL) > (coalesce(b, 0), b IS NOT NULL) END),
  max(CASE WHEN a IS NULL AND b IS NULL THEN (coalesce(a, 0), a IS NOT NULL) > (coalesce(b, 0), b IS NOT NULL) END),
  'b' > 'a'
FROM v
