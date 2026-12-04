SELECT o."Working Day", NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" GROUP BY o."Working Day"
