-- March and April 2024 picked: sales, the same dates a year back (DATEADD, SAMEPERIODLASTYEAR), the whole prior
-- year (PARALLELPERIOD), and the YoY % against the DATEADD prior year.
WITH sel AS (SELECT "Date" AS d FROM "Date" WHERE (Year, Month) IN ((2024, 3), (2024, 4))),
py AS (SELECT x."Date" AS d FROM "Date" x WHERE x."Date" IN (SELECT d - INTERVAL 1 YEAR FROM sel)),
pp AS (SELECT x."Date" AS d FROM "Date" x WHERE x.Year IN (SELECT year(d) - 1 FROM sel)),
s AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS amt FROM Sales),
v AS (SELECT (SELECT sum(amt) FROM s WHERE d IN (SELECT d FROM sel)) AS cur,
             (SELECT sum(amt) FROM s WHERE d IN (SELECT d FROM py)) AS py,
             (SELECT sum(amt) FROM s WHERE d IN (SELECT d FROM pp)) AS pp)
SELECT cur, py, py, pp, CASE WHEN cur IS NOT NULL AND py IS NOT NULL AND py <> 0 THEN (cur - py) / py END FROM v
