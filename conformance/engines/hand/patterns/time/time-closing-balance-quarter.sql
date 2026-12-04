-- By year and quarter: the snapshots summed, and the stock on the quarter's last date (the end of
-- its last month, and its last date).
WITH q AS (SELECT "Year", "Quarter", MAX("Date") AS last_day FROM "Date" GROUP BY ALL),
v AS (
  SELECT q."Year", q."Quarter",
    (SELECT SUM(i."On Hand") FROM "Inventory" i JOIN "Date" d ON d."Date" = i."Date" WHERE d."Year" = q."Year" AND d."Quarter" = q."Quarter") AS summed,
    (SELECT SUM(i."On Hand") FROM "Inventory" i WHERE i."Date" = q.last_day) AS closing
  FROM q)
SELECT "Year", "Quarter", summed, closing, closing FROM v
WHERE summed IS NOT NULL OR closing IS NOT NULL ORDER BY "Year", "Quarter"
