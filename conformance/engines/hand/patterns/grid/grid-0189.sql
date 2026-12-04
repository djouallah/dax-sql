SELECT o.Weekday, NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" WHERE o.Quarter BETWEEN 1 AND 1 GROUP BY o.Weekday
