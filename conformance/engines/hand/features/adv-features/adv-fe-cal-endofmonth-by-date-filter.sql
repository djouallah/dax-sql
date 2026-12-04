WITH sel AS (SELECT * FROM "Date" WHERE "Date" BETWEEN DATE '2024-02-27' AND DATE '2024-02-28'),
eom AS (SELECT MAX("Date") AS d FROM "Date" WHERE "Month" = (SELECT "Month" FROM sel WHERE "Date" = (SELECT MAX("Date") FROM sel))),
som AS (SELECT MIN("Date") AS d FROM "Date" WHERE "Month" = (SELECT "Month" FROM sel WHERE "Date" = (SELECT MIN("Date") FROM sel)))
SELECT (SELECT d FROM eom) AS "end", (SELECT d FROM som) AS start, (SELECT COUNT(d) FROM eom) AS end_count
