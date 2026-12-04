SELECT o.Weekday, NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" WHERE f."Line Number" IN (2, 4) GROUP BY o.Weekday
