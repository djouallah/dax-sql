-- DATESYTD with a 30 June year end in May 2024: from 1 July of the year before to the last selected date.
WITH sel AS (SELECT max("Date") AS m FROM "Date" WHERE "Year" = 2024 AND "Month" = 5),
st AS (SELECT CASE WHEN make_date(year(m), 6, 30) < m THEN make_date(year(m), 6, 30) + 1 ELSE make_date(year(m) - 1, 6, 30) + 1 END AS lo, m FROM sel),
r AS (SELECT "Date" AS d FROM st JOIN "Date" ON "Date" BETWEEN lo AND m)
SELECT nullif(count(*), 0), min(d) FROM r
