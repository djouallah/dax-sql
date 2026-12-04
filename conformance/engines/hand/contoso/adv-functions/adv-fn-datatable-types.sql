-- DATATABLE: currency rounded to four places, blanks, dates from text; blank sorts first.
SELECT * FROM (VALUES (1, round(1.23456, 4), true, TIMESTAMP '2024-02-29', 'a'),
                      (NULL, NULL, NULL, NULL, NULL),
                      (3, -0.5, false, TIMESTAMP '2024-01-01 13:30:00', '')) t(n, c, b, d, s)
ORDER BY n NULLS FIRST
