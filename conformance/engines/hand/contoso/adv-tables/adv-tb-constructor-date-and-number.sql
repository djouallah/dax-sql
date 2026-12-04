-- A table constructor of a date and a number: the column is a number (a date is its day count
-- from 1899-12-30), plus 1 adds one.
SELECT v, v + 1
FROM (VALUES (datediff('day', DATE '1899-12-30', DATE '2024-01-01')), (1)) t(v)
ORDER BY v
