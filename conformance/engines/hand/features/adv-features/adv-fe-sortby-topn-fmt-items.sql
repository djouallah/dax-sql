-- the calculation group's items (no blank row): by text, by Ordinal
WITH f AS (SELECT * FROM (VALUES ('Value', 0), ('Format String', 1), ('Formatted', 2), ('Thousands', 3)) AS t(fmt, ord))
SELECT
  (SELECT string_agg(fmt, ',' ORDER BY lower(fmt)) FROM (SELECT fmt FROM f ORDER BY lower(fmt) LIMIT 2)),
  (SELECT string_agg(fmt, ',' ORDER BY ord) FROM f),
  (SELECT fmt FROM f ORDER BY lower(fmt) LIMIT 1),
  (SELECT count(*) FROM f)
