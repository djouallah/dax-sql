-- TOPN 2 by v descending: a blank compares as 0, so it ranks between 5 and -2
SELECT v FROM (VALUES (5), (NULL), (-2)) AS t(v)
ORDER BY COALESCE(v, 0) DESC
LIMIT 2
