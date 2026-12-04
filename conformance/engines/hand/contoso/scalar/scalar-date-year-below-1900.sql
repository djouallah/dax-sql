-- DATE adds 1900 to a year below 100, keeps a year from 100 on.
WITH y(v) AS (SELECT max(Year) - 1924 FROM "Date"),
x(i, yr, mo, dy) AS (SELECT 1, 100, 1, 1 UNION ALL SELECT 2, 1899, 12, 31 UNION ALL SELECT 3, 99, 1, 1 UNION ALL SELECT 4, v, 3, 1 FROM y),
r AS (SELECT i, make_date(CASE WHEN yr < 100 THEN yr + 1900 ELSE yr END, mo, dy)::TIMESTAMP AS d FROM x)
SELECT (SELECT d FROM r WHERE i = 1), (SELECT d FROM r WHERE i = 2), (SELECT d FROM r WHERE i = 3), (SELECT d FROM r WHERE i = 4)
