-- DATEADD by days: the selected dates moved, only those in the date table; none is a blank count.
WITH fwd AS (SELECT "Date"::DATE + 10 AS d FROM "Date" WHERE "Date"::DATE BETWEEN DATE '2024-12-20' AND DATE '2024-12-31'),
back AS (SELECT "Date"::DATE - 400 AS d FROM "Date" WHERE "Year" = 2024 AND "Month" = 1),
out AS (SELECT "Date"::DATE + 1 AS d FROM "Date" WHERE "Date"::DATE = DATE '2024-12-31')
SELECT (SELECT nullif(count(*), 0) FROM "Date" WHERE "Date"::DATE IN (SELECT d FROM fwd)),
       (SELECT min("Date") FROM "Date" WHERE "Date"::DATE IN (SELECT d FROM fwd)),
       (SELECT nullif(count(*), 0) FROM "Date" WHERE "Date"::DATE IN (SELECT d FROM back)),
       (SELECT nullif(count(*), 0) FROM "Date" WHERE "Date"::DATE IN (SELECT d FROM out))
