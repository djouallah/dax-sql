-- DATESYTD of two days: from 1 January of the last day's year to the last day.
WITH sel AS (SELECT max("Date") AS m FROM "Date" WHERE "Date" IN (DATE '2024-02-10', DATE '2024-07-15'))
SELECT (SELECT nullif(count(*), 0) FROM "Date", sel WHERE "Date" BETWEEN date_trunc('year', m) AND m),
  (SELECT sum(Amount) FROM Sales, sel WHERE OrderDate BETWEEN date_trunc('year', m) AND m),
  (SELECT sum(Amount) FROM Sales, sel WHERE OrderDate BETWEEN date_trunc('year', m) AND m)
