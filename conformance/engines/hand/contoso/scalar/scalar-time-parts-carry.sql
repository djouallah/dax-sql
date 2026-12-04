-- TIME(h, m, s) is the time of h*3600+m*60+s seconds, past a day wrapped, on day 0 (1899-12-30).
WITH t(i, h, m, s) AS (VALUES (1, 27, 0, 0), (2, 10, 75, 0), (3, 1, 0, 61), (4, 23, 59, 60), (5, 25, 30, 0), (6, 0, 1500, 0)),
r AS (SELECT i, TIMESTAMP '1899-12-30' + to_seconds((h * 3600 + m * 60 + s) % 86400) AS ts FROM t)
SELECT (SELECT ts FROM r WHERE i = 1), (SELECT ts FROM r WHERE i = 2), (SELECT ts FROM r WHERE i = 3), (SELECT ts FROM r WHERE i = 4),
       (SELECT hour(ts) FROM r WHERE i = 5), (SELECT ts FROM r WHERE i = 6), (SELECT minute(ts) FROM r WHERE i = 2)
