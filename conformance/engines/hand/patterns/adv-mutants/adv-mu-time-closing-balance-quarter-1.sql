-- Per year, quarter and category: the inventory summed over the quarter, and the inventory on the
-- quarter's last date (CLOSINGBALANCEMONTH: end of the month of the last date; LASTDATE: last date);
-- combinations whose measures are all blank are dropped.
WITH q AS (SELECT "Year" AS y, "Quarter" AS q, MAX("Date") AS qend FROM "Date" GROUP BY 1, 2),
inv AS (SELECT d."Year" AS y, d."Quarter" AS q, d."Date" AS dt, c."Category" AS cat, i."On Hand" AS oh
        FROM Inventory i JOIN "Date" d ON d."Date" = i."Date"
        JOIN Product p ON p."ProductKey" = i."ProductKey"
        JOIN Subcategory sc ON sc."SubcategoryKey" = p."SubcategoryKey"
        JOIN Category c ON c."CategoryKey" = sc."CategoryKey"),
g AS (SELECT q.y, q.q, cat.cat,
             (SELECT SUM(oh) FROM inv WHERE inv.y = q.y AND inv.q = q.q AND inv.cat = cat.cat) AS summed,
             (SELECT SUM(oh) FROM inv WHERE inv.dt = last_day(q.qend) AND inv.cat = cat.cat) AS closing,
             (SELECT SUM(oh) FROM inv WHERE inv.dt = q.qend AND inv.cat = cat.cat) AS lastd
      FROM q CROSS JOIN (SELECT DISTINCT "Category" AS cat FROM Category) cat)
SELECT y, q, cat, summed, closing, lastd FROM g
WHERE summed IS NOT NULL OR closing IS NOT NULL OR lastd IS NOT NULL
ORDER BY y, q, cat
