-- Per year: the smallest return; the top 2 (ties kept).
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT y."Year", (SELECT min(x.ReturnQty) FROM Returns x JOIN "Date" d ON d."Date" = x."Date" WHERE d."Year" = y."Year") AS m0 FROM years y)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 2
