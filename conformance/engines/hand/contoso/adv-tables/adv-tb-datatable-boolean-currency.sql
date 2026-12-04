-- DATATABLE with a CURRENCY column: values rounded to four decimals.
SELECT b, c, c * 3, NOT b
FROM (SELECT b, round(c, 4)::DECIMAL(19, 4) AS c FROM (VALUES (true, 1.23456), (false, -2.5)) t(b, c))
ORDER BY c
