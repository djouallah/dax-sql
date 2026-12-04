-- As CALCULATE filter arguments the shifts see every date (all dates a year back / forward), which
-- meets the one-day filter on the same column: nothing. Inside COUNTROWS the forward shift sees the
-- one day: that day a year on.
WITH alld AS (SELECT "Date" FROM "Date"),
back AS (SELECT DISTINCT (a."Date" - INTERVAL 1 YEAR)::DATE AS d FROM alld a),
fwd AS (SELECT DISTINCT (a."Date" + INTERVAL 1 YEAR)::DATE AS d FROM alld a),
fwd1 AS (SELECT "Date" FROM "Date" WHERE "Date" = (DATE '2023-02-28' + INTERVAL 1 YEAR)::DATE)
SELECT (SELECT sum(Amount) FROM Sales WHERE OrderDate IN (SELECT d FROM back) AND OrderDate = DATE '2024-02-29'),
       (SELECT max("Date") FROM "Date" WHERE "Date" IN (SELECT d FROM back) AND "Date" = DATE '2024-02-29'),
       (SELECT nullif(count(*), 0) FROM fwd1),
       (SELECT max("Date") FROM "Date" WHERE "Date" IN (SELECT d FROM fwd) AND "Date" = DATE '2023-02-28')
