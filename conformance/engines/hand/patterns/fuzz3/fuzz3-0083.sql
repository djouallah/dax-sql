-- m0: the stock on hand at the Date table's last date. m1: the larger of the inventory's rows and the
-- whole budget, over the largest net price.
WITH last AS (SELECT max("Date") AS d FROM "Date")
SELECT (SELECT sum("On Hand") FROM Inventory, last WHERE Inventory."Date" = last.d),
       greatest((SELECT count(*) FROM Inventory), (SELECT sum(Budget) FROM Budget))::DOUBLE
         / (SELECT max("Net Price") FROM Sales)
