-- datetime - datetime is a datetime: the days (with the fraction) from day 0, 1899-12-30; date - date a date.
-- Multiplied by 1.0 it is the number of days.
WITH d AS (SELECT max(Date) AS mx, min(Date) AS mn FROM "Date"),
a(x) AS (SELECT (DATE '2024-01-02' + INTERVAL 6 HOUR) - (DATE '2024-01-01' + INTERVAL 18 HOUR))
SELECT TIMESTAMP '1899-12-30' + a.x,
       DATE '1899-12-30' + (DATE '2024-03-01' - DATE '2024-02-01')::INTEGER,
       TIMESTAMP '1899-12-30' + ((mx::TIMESTAMP + INTERVAL 12 HOUR) - mn::TIMESTAMP),
       epoch(a.x) / 86400.0
FROM d, a
