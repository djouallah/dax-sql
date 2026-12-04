-- DATESINPERIOD back one month from 2023-11-17, then TOTALYTD: from that year's start to its last date.
WITH p AS (SELECT "Date" FROM "Date" WHERE "Date" > DATE '2023-11-17' - INTERVAL 1 MONTH AND "Date" <= DATE '2023-11-17'),
y AS (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN make_date(year((SELECT max("Date") FROM p)), 1, 1) AND (SELECT max("Date") FROM p))
SELECT sum(Qty) FROM Sales WHERE OrderDate IN (SELECT "Date" FROM y)
