-- Blank joins blank.
SELECT l.k, l.l, r.r
FROM (VALUES (1, 'left'), (NULL, 'left')) l(k, l)
JOIN (VALUES (NULL, 'right'), (2, 'right'), (1, 'right')) r(k, r) ON l.k IS NOT DISTINCT FROM r.k
ORDER BY l.k NULLS FIRST
