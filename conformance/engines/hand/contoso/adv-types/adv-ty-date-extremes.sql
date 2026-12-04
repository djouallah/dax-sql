-- DATE rounds its arguments and rolls months and days over; a date minus a date is the date of the
-- difference's serial (from 1899-12-30); 1900 has no 29 February; 1900-01-01 is serial 2.
WITH p(k, y, m, d) AS (VALUES ('a', 9999, 12, 31), ('e', 2024, 2.9, 1.9), ('f', 2024.7, 1, 1)),
r AS (SELECT k, make_date(round(y)::INTEGER, 1, 1) + to_months(round(m)::INTEGER - 1) + to_days(round(d)::INTEGER - 1) AS v FROM p)
SELECT (SELECT v::DATE FROM r WHERE k = 'a'),
       DATE '1899-12-30' + datediff('day', DATE '1900-02-28', DATE '1900-03-01')::INTEGER,
       datediff('day', DATE '1899-12-30', DATE '1900-01-01'),
       DATE '1900-01-01' - 1,
       (SELECT v::DATE FROM r WHERE k = 'e'),
       (SELECT v::DATE FROM r WHERE k = 'f')
