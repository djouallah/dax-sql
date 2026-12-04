-- DIVIDE: a blank numerator gives blank; else the alternate (or blank) when the denominator is 0 or blank.
WITH d(k, n, m, alt) AS (VALUES (0, 1, 0, NULL), (1, 1, 0, -1), (2, 0, 0, -2), (3, NULL, 1, NULL), (4, 1, NULL, -3), (5, NULL, NULL, -4), (6, -7, 2, NULL)),
     r AS (SELECT k, CASE WHEN n IS NULL THEN NULL WHEN coalesce(m, 0) = 0 THEN alt ELSE CAST(n AS DOUBLE) / m END AS v FROM d)
SELECT max(v) FILTER (k = 0), max(v) FILTER (k = 1), max(v) FILTER (k = 2), max(v) FILTER (k = 3),
       max(v) FILTER (k = 4), max(v) FILTER (k = 5), max(v) FILTER (k = 6) FROM r
