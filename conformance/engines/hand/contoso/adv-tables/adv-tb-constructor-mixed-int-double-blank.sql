-- A table constructor of integer, decimal and blank: blank * 2 is blank, blank & "!" is "!".
SELECT v1, v2, v1 * 2, coalesce(v2, '') || '!'
FROM (VALUES (1.0::DOUBLE, 'a'), (2.5, NULL), (NULL, 'c')) t(v1, v2)
ORDER BY v1 NULLS FIRST
