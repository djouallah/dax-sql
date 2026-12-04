-- a number as a datetime: days and fractions of a day, the time rounded to 1/300 s (datetime's ticks),
-- then HOUR / MINUTE / SECOND truncate
WITH v(k, x) AS (VALUES ('a', 59.6 / 86400), ('b', 59.6 / 86400), ('c', 0.4 / 86400), ('d', 0.999999), ('e', 1.25),
    ('f', 0.0104166666666667), ('g', 1.0 / 86400 + 0.5 / 86400), ('h', 0.99999999)),
s AS (SELECT k, CAST(floor(round((x - floor(x)) * 86400 * 300) / 300) AS BIGINT) % 86400 AS sec FROM v)
SELECT (SELECT sec % 60 FROM s WHERE k = 'a'), (SELECT sec // 60 % 60 FROM s WHERE k = 'b'), (SELECT sec % 60 FROM s WHERE k = 'c'),
       (SELECT sec // 3600 FROM s WHERE k = 'd'), (SELECT sec // 3600 FROM s WHERE k = 'e'), (SELECT sec // 60 % 60 FROM s WHERE k = 'f'),
       (SELECT sec % 60 FROM s WHERE k = 'g'), (SELECT sec // 3600 FROM s WHERE k = 'h')
