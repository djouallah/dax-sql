-- From 2024-02-29 back twelve months and one year: the day after the date shifted back (2023-02-28).
WITH m12 AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2024-02-29' - INTERVAL 12 MONTH AND "Date" <= DATE '2024-02-29'),
y1 AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2024-02-29' - INTERVAL 1 YEAR AND "Date" <= DATE '2024-02-29')
SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM m12)),
       (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM y1)),
       (SELECT nullif(count(*), 0) FROM y1),
       (SELECT min("Date") FROM y1),
       (SELECT min("Date") FROM m12)
