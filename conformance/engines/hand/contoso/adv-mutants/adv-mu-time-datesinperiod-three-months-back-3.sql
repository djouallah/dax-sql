-- Three months forward from 2024-11-30: the dates of the table from it on, before the date three months on.
WITH d AS (SELECT "Date" FROM "Date" WHERE "Date" >= DATE '2024-11-30'
           AND "Date" < CASE WHEN DATE '2024-11-30' = last_day(DATE '2024-11-30') THEN last_day(DATE '2024-11-30' + INTERVAL 3 MONTH) ELSE DATE '2024-11-30' + INTERVAL 3 MONTH END)
SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM d)),
       (SELECT nullif(count(*), 0) FROM d),
       (SELECT max("Date") FROM d)
