SELECT NULLIF(COUNT(DISTINCT f.CustomerKey), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date"
