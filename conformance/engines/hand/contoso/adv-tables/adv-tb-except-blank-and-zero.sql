-- Set operations tell 0 from blank.
SELECT v FROM (VALUES (0), (NULL)) t(v)
WHERE NOT EXISTS (SELECT 1 FROM (VALUES (NULL::INT)) u(w) WHERE w IS NOT DISTINCT FROM v)
