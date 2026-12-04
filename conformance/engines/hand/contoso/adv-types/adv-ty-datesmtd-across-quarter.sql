-- DATESMTD/QTD/YTD: from the start of the month/quarter/year of the last selected date to it.
WITH sel AS (SELECT max("Date") AS m FROM "Date" WHERE "Date" BETWEEN DATE '2024-03-25' AND DATE '2024-04-05'),
d AS (SELECT "Date" AS d FROM "Date")
SELECT (SELECT nullif(count(*), 0) FROM d, sel WHERE d BETWEEN date_trunc('month', m) AND m),
  (SELECT nullif(count(*), 0) FROM d, sel WHERE d BETWEEN date_trunc('quarter', m) AND m),
  (SELECT nullif(count(*), 0) FROM d, sel WHERE d BETWEEN date_trunc('year', m) AND m),
  (SELECT sum(Amount) FROM Sales, sel WHERE OrderDate BETWEEN date_trunc('quarter', m) AND m)
