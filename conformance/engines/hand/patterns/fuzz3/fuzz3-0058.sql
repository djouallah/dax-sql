-- Customer does not filter Inventory: the stock on the last date with snapshots, for every country
-- (and the blank row of Customer).
WITH c AS (SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL),
     s AS (SELECT sum("On Hand") AS v FROM Inventory WHERE "Date" = (SELECT max(i."Date") FROM Inventory i JOIN "Date" d ON d."Date" = i."Date"))
SELECT c.Country, coalesce(round(s.v, 1), 0) FROM c, s
