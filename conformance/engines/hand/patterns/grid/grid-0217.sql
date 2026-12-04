SELECT SUM(f.Quantity * f."Net Price") / NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Delivery Date" = o."Date"
