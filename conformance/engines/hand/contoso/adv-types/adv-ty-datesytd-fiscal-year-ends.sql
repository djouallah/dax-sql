-- DATESYTD with a year end month/day: from the day after the last year end on or before the last selected date.
WITH sel AS (SELECT max("Date") AS m FROM "Date" WHERE "Year" = 2024 AND "Month" = 5),
ye(k, mo, dy) AS (VALUES ('dec', 12, 31), ('jun', 6, 30), ('mar', 3, 31), ('sep', 9, 30)),
st AS (SELECT k, CASE WHEN make_date(year(m), mo, dy) < m THEN make_date(year(m), mo, dy) + 1 ELSE make_date(year(m) - 1, mo, dy) + 1 END AS lo, m FROM sel, ye),
r AS (SELECT k, "Date" AS d FROM st JOIN "Date" ON "Date" BETWEEN lo AND m)
SELECT (SELECT nullif(count(*), 0) FROM r WHERE k = 'dec'), (SELECT nullif(count(*), 0) FROM r WHERE k = 'jun'),
  (SELECT nullif(count(*), 0) FROM r WHERE k = 'mar'), (SELECT nullif(count(*), 0) FROM r WHERE k = 'sep'),
  (SELECT min(d) FROM r WHERE k = 'mar')
