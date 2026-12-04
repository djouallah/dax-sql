-- the stored text is at most 32 764 characters (longer values are cut there)
WITH e AS (SELECT left("Long Text", 32764) AS t FROM "Edge")
SELECT
  NULLIF((SELECT COUNT(*) FROM e WHERE lower(t) = lower(repeat('0123456789', 999) || 'TENTHOUSA!')), 0) AS rept_match,
  (SELECT COUNT(DISTINCT lower(t)) + MAX(CASE WHEN t IS NULL THEN 1 ELSE 0 END) FROM e) AS "distinct",
  (SELECT COUNT(DISTINCT lower(t)) + MAX(CASE WHEN t IS NULL THEN 1 ELSE 0 END) FROM e) AS "values",
  NULLIF((SELECT COUNT(*) FROM e WHERE lower(t) = lower(upper(repeat('abcdefghij', 3999) || 'FORTYK-END'))), 0) AS upper_match
