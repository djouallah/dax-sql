-- DISTINCT ignores case and keeps the first spelling.
WITH t(i, c) AS (VALUES (1, 'RED'), (2, 'red'), (3, 'Red')),
d AS (SELECT lower(c) AS k, arg_min(c, i) AS c, min(i) AS i FROM t GROUP BY lower(c))
SELECT (SELECT string_agg(c, ',' ORDER BY i) FROM d)
