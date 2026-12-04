-- Numbers are day serials from 1899-12-30, text a date; time parts truncate to the second;
-- day -1 is 1899-12-29.
WITH s(x) AS (SELECT TIMESTAMP '1899-12-30')
SELECT year(x + INTERVAL 45351 DAY), month(x + to_microseconds(CAST(45351.9 * 86400e6 AS BIGINT))), day(DATE '2024-02-29'),
       hour(x + to_microseconds(CAST(0.75 * 86400e6 AS BIGINT))),
       minute(x + to_microseconds(CAST(round((0.75 + 1 / 1440) * 86400e6) AS BIGINT))),
       second(x + to_microseconds(CAST((1 * 3600 + 59 * 60 + 59 + 0.6) * 1e6 AS BIGINT))),
       year(x - INTERVAL 1 DAY) FROM s
