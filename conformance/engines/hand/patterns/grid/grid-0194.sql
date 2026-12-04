SELECT o."Working Day", SUM(f.Quantity * f."Unit Cost") AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" WHERE o.YearMonth = 202309 GROUP BY o."Working Day"
