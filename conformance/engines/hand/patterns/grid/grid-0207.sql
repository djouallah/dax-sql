SELECT SUM(f.Quantity) AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date"
