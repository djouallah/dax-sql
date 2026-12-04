-- Date parts of a serial number: the day (days from 1899-12-30, the integer part) it falls on;
-- WEEKDAY counts from Sunday = 1.
WITH s(k, x) AS (VALUES ('y1', 1::DOUBLE), ('60', 60), ('0', 0), ('-1', -1), ('yf', 45292.9)),
d AS (SELECT k, DATE '1899-12-30' + trunc(x)::INTEGER AS d FROM s)
SELECT (SELECT year(d) FROM d WHERE k = 'y1'), (SELECT month(d) FROM d WHERE k = '60'), (SELECT day(d) FROM d WHERE k = '60'),
       (SELECT month(d) FROM d WHERE k = '0'), (SELECT day(d) FROM d WHERE k = '0'), (SELECT dayofweek(d) + 1 FROM d WHERE k = '0'),
       (SELECT year(d) FROM d WHERE k = '-1'), quarter(DATE '2024-12-31'), quarter(DATE '2024-04-01'),
       (SELECT year(d) FROM d WHERE k = 'yf')
