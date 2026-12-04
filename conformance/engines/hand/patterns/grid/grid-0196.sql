SELECT o."Working Day", f."Line Number", NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" GROUP BY o."Working Day", f."Line Number"
