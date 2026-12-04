-- DATATABLE with blanks: blank + 1 is 1.
SELECT i, s, d, coalesce(i, 0) + 1, d IS NULL
FROM (VALUES (1, NULL, TIMESTAMP '2024-01-01'), (NULL, 'b', NULL)) t(i, s, d)
ORDER BY i NULLS FIRST
