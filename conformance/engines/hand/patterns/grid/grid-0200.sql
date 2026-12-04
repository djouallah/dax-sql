SELECT o."Day Name", NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Order Date" = o."Date" WHERE f.CustomerKey <> 38 GROUP BY o."Day Name"
