-- DATATABLE's declared types: d a datetime, x a double; YEAR, the next day, x / 2.
WITH t AS (SELECT * FROM (VALUES (TIMESTAMP '2024-01-31', 1::DOUBLE, 'a'), (TIMESTAMP '2024-02-29', 2::DOUBLE, 'b')) t(d, x, s))
SELECT d, x, s, year(d), d + INTERVAL 1 DAY, x / 2 FROM t ORDER BY d
