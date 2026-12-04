-- Colors whose upper case equals "red" or whose first letter is "b", case-insensitively.
WITH k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
f AS (SELECT Color FROM k WHERE lower(upper(coalesce(Color, ''))) = lower('red') OR lower(left(coalesce(Color, ''), 1)) = lower('b'))
SELECT f.Color, (SELECT nullif(count(*), 0) FROM Product p WHERE p.Color IS NOT DISTINCT FROM f.Color) AS n
FROM f WHERE n IS NOT NULL ORDER BY f.Color NULLS FIRST
