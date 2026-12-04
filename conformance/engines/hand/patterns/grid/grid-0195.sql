SELECT o."Working Day", NULLIF(COUNT(DISTINCT f.CustomerKey), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" WHERE f.EmployeeKey IS NOT NULL GROUP BY o."Working Day"
