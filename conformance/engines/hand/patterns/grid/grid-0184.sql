SELECT o.City, NULLIF(COUNT(DISTINCT f.CustomerKey), 0) AS v FROM Sales AS f JOIN Customer AS o ON f.CustomerKey = o.CustomerKey WHERE o."Birth Year" IS NOT NULL GROUP BY o.City
