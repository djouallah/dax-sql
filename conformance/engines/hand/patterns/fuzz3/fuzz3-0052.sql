-- DATESINPERIOD(2023-04-26, -1 MONTH) = 2023-03-27 .. 2023-04-26; TOTALYTD over it: from the
-- 1 January of its last date's year to that date.
WITH p AS (SELECT max("Date") AS hi FROM "Date" WHERE "Date" > DATE '2023-04-26' - INTERVAL 1 MONTH AND "Date" <= DATE '2023-04-26')
SELECT sum(s.Quantity) FROM Sales s, p
WHERE s."Order Date" BETWEEN date_trunc('year', p.hi)::DATE AND p.hi
