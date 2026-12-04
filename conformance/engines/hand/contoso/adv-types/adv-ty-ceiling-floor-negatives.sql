-- CEILING(x, s) = ceil(x / s) * s and FLOOR(x, s) = floor(x / s) * s (a negative s rounds away from
-- zero), 0 when s is 0; ISO.CEILING rounds up by |s| (1 by default).
WITH t(x, s) AS (VALUES (-2.5::DOUBLE, 1::DOUBLE), (-2.5, -1), (2.5, 0), (2.1, 1), (4.1, 2), (-4.1, 2))
SELECT (SELECT ceil(x / s) * s FROM t WHERE x = -2.5 AND s = 1),
       (SELECT ceil(x / s) * s FROM t WHERE x = -2.5 AND s = -1),
       (SELECT floor(x / s) * s FROM t WHERE x = -2.5 AND s = 1),
       (SELECT floor(x / s) * s FROM t WHERE x = -2.5 AND s = -1),
       (SELECT CASE WHEN s = 0 THEN 0 ELSE ceil(x / s) * s END FROM t WHERE x = 2.5 AND s = 0),
       (SELECT ceil(x / abs(s)) * abs(s) FROM t WHERE x = -2.5 AND s = 1),
       (SELECT ceil(x / abs(s)) * abs(s) FROM t WHERE x = -2.5 AND s = -1),
       (SELECT ceil(x / abs(s)) * abs(s) FROM t WHERE x = 2.1 AND s = 1),
       (SELECT ceil(x / s) * s FROM t WHERE x = 4.1 AND s = 2),
       (SELECT floor(x / s) * s FROM t WHERE x = -4.1 AND s = 2)
