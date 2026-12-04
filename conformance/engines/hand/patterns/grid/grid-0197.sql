SELECT SUM(f.Quantity * f."Net Price") / NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date"
