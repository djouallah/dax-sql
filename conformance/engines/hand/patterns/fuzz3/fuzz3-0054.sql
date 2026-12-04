-- Customer does not filter Inventory; the inner DATESINPERIOD(2023-03-10, -12 MONTH) replaces the
-- outer PARALLELPERIOD on 'Date'[Date]: one sum for every city (and Customer's blank row);
-- TOPN 3 by m0 DESC, City ASC.
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     v AS (SELECT sum(i."On Hand") AS m0 FROM Inventory i JOIN "Date" d ON d."Date" = i."Date"
           WHERE d."Date" > DATE '2023-03-10' - INTERVAL 12 MONTH AND d."Date" <= DATE '2023-03-10')
SELECT c.City, v.m0 FROM c, v ORDER BY v.m0 DESC NULLS LAST, c.City ASC NULLS FIRST LIMIT 3
