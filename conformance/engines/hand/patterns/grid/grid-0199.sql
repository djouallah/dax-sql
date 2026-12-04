SELECT o."Day Name", SUM(f.Quantity * f."Unit Cost") AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Order Date" = o."Date" WHERE o."Working Day" IS NOT NULL GROUP BY o."Day Name"
