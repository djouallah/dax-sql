-- PARALLELPERIOD from the non working days of February and August 2024: the whole years and the
-- whole quarters one back, from the first date's period to the last date's.
WITH c AS (SELECT "Date" AS d FROM "Date" WHERE Year = 2024 AND NOT "Working Day" AND Month IN (2, 8)),
py AS (SELECT d."Date" FROM "Date" d WHERE d.Year BETWEEN (SELECT min(year(c.d)) - 1 FROM c) AND (SELECT max(year(c.d)) - 1 FROM c)),
pq AS (SELECT d."Date" FROM "Date" d WHERE d.Year * 4 + d.Quarter BETWEEN (SELECT min(year(c.d) * 4 + quarter(c.d)) - 1 FROM c) AND (SELECT max(year(c.d) * 4 + quarter(c.d)) - 1 FROM c)),
amt AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS v FROM Sales)
SELECT nullif((SELECT count(*) FROM py), 0), (SELECT sum(v) FROM amt WHERE d IN (SELECT "Date" FROM py)),
       nullif((SELECT count(*) FROM pq), 0), (SELECT sum(v) FROM amt WHERE d IN (SELECT "Date" FROM pq))
