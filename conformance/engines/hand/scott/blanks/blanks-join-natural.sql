-- NATURALINNERJOIN on k: a blank key meets a blank key.
WITH l(k, ename) AS (VALUES (NULL::BIGINT, 'KING'), (7839, 'JONES')),
     r(k, pname) AS (VALUES (NULL::BIGINT, 'TRAMP'), (7839, 'REX'))
SELECT l.k, l.ename, r.pname
FROM l JOIN r ON l.k IS NOT DISTINCT FROM r.k
ORDER BY l.ename
