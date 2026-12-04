-- CONTAINSSTRINGEXACT reads a blank text as '' (it holds ''); CONTAINSSTRING of a blank is false.
SELECT contains(coalesce(NULL, ''), ''), contains(coalesce(NULL, ''), 'a'), coalesce(CAST(NULL AS VARCHAR) ILIKE '%%', false)
