-- The working days of March 2024; each shifted a year back and a month back (clamped to the month's
-- end), kept where in the date table.
WITH c AS (SELECT "Date" AS d FROM "Date" WHERE Year = 2024 AND Month = 3 AND "Working Day"),
py AS (SELECT DISTINCT (d - INTERVAL 1 YEAR)::DATE AS d FROM c WHERE (d - INTERVAL 1 YEAR)::DATE IN (SELECT "Date" FROM "Date")),
pm AS (SELECT DISTINCT (d - INTERVAL 1 MONTH)::DATE AS d FROM c WHERE (d - INTERVAL 1 MONTH)::DATE IN (SELECT "Date" FROM "Date")),
amt AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS v FROM Sales)
SELECT (SELECT sum(v) FROM amt WHERE d IN (SELECT d FROM c)), (SELECT sum(v) FROM amt WHERE d IN (SELECT d FROM py)),
       nullif((SELECT count(*) FROM py), 0), (SELECT sum(v) FROM amt WHERE d IN (SELECT d FROM pm)),
       nullif((SELECT count(*) FROM pm), 0)
