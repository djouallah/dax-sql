-- Per year: returns from the year's start to its last date; the 2 lowest (ties kept).
WITH r AS (SELECT d."Year", count(*) AS m0 FROM Returns x JOIN "Date" d ON d."Date" = x."Date" GROUP BY d."Year")
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 2
