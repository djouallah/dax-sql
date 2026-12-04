-- CONTAINSSTRING: wildcards (* any, ? one, ~ escapes), case ignored; CONTAINSSTRINGEXACT: neither.
-- A blank text contains nothing under CONTAINSSTRING.
SELECT 'abc' ILIKE '%a%c%', 'abc' ILIKE '%a_c%', 'abc' ILIKE '%B%', 'a*c' ILIKE '%*%',
       contains('abc', 'B'), contains('abc', 'a*c'), contains('abc', ''), coalesce(CAST(NULL AS VARCHAR) ILIKE '%%', false)
