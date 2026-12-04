-- MIN / MAX of two values: a blank compared as 0, and a blank that wins stays blank.
WITH x(i, a, b) AS (VALUES (1, -1, NULL::INTEGER), (2, 1, NULL), (3, NULL, NULL), (4, NULL, -5), (5, 2, NULL)),
r AS (SELECT i, CASE WHEN coalesce(b, 0) > coalesce(a, 0) THEN b ELSE a END AS mx,
                CASE WHEN coalesce(b, 0) < coalesce(a, 0) THEN b ELSE a END AS mn FROM x)
SELECT (SELECT mx FROM r WHERE i = 1), (SELECT mn FROM r WHERE i = 2), (SELECT mx FROM r WHERE i = 3),
       (SELECT mn FROM r WHERE i = 4), (SELECT mx FROM r WHERE i = 5)
