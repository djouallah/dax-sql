-- Per year (and Date's blank row): for each product, on hand at its last inventory date of the year.
WITH inv AS (SELECT i.ProductKey, d.Year, i.Date, i."On Hand" FROM Inventory i JOIN "Date" d ON d.Date = i.Date),
last AS (SELECT ProductKey, Year, max(Date) AS md FROM inv GROUP BY ProductKey, Year),
y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
t AS (SELECT y.Year, (SELECT sum(inv."On Hand") FROM inv JOIN last ON last.ProductKey = inv.ProductKey AND last.Year = inv.Year
                      WHERE inv.Date = last.md AND inv.Year = y.Year) AS m0 FROM y)
SELECT Year, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Year ASC NULLS FIRST) AS r FROM t) WHERE r <= 5
